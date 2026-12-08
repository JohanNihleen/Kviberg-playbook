-- 12: Träning – Lagets övningar + träningspass (övningsbank steg 3).
-- Pass: blocks = [{k:'ex'|'tac'|'txt', ref (övnings-uuid | kombinations-id), name (ögonblicksbild), text, min, note, par (körs samtidigt som föregående = station)}]
-- Mallar: template=true, team_id null, day null, src_team = laget som skapade mallen.
create table if not exists public.team_exercises(
  team_id uuid not null references public.teams(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key(team_id,exercise_id));
create index if not exists team_exercises_ex_idx on public.team_exercises(exercise_id);
alter table public.team_exercises enable row level security;

create table if not exists public.sessions(
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  src_team uuid references public.teams(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  template boolean not null default false,
  published boolean not null default false,
  day date,
  start_time time,
  place text not null default '' check (length(place)<=80),
  title text not null default '' check (length(title)<=80),
  note text not null default '' check (length(note)<=2000),
  blocks jsonb not null default '[]' check (jsonb_typeof(blocks)='array' and length(blocks::text)<=60000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sessions_kind check ((template and team_id is null and day is null and not published) or (not template and team_id is not null)));
create index if not exists sessions_team_idx on public.sessions(team_id, day);
create index if not exists sessions_club_tpl_idx on public.sessions(club_id) where template;
alter table public.sessions enable row level security;

create table if not exists public.session_views(
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now(),
  primary key(session_id,user_id));
create index if not exists session_views_user_idx on public.session_views(user_id);
alter table public.session_views enable row level security;

-- ---------- hjälp ----------
create or replace function public.tr_can_edit(s public.sessions) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and case
    when not s.template then coalesce(public.team_role(s.team_id),'') in ('coach','clubadmin')
    else s.created_by=auth.uid() or (s.src_team is not null and public.team_role(s.src_team)='coach') or public.is_club_admin(s.club_id) end
$$;

create or replace function public.tr_json(s public.sessions) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',s.id,'template',s.template,'published',s.published,'day',s.day,
    'start',to_char(s.start_time,'HH24:MI'),'place',s.place,'title',s.title,'note',s.note,'blocks',s.blocks,
    'src_team_name',(select name from public.teams where id=s.src_team),
    'by',(select trim(first_name||' '||last_name) from public.profiles where id=s.created_by),
    'can_edit',public.tr_can_edit(s),
    'seen',auth.uid() is not null and (s.created_by=auth.uid() or exists(select 1 from public.session_views v where v.session_id=s.id and v.user_id=auth.uid())),
    'updated_at',s.updated_at)
$$;

-- Lagets pass, Lagets övningar och alla övningar som behövs för att visa dem (bara klubbens egna/gemensamma).
-- p_role: coach/clubadmin ser utkast och klubbens mallar; player/view bara publicerade pass.
create or replace function public.tr_data(p_team uuid, p_role text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c uuid; mgr boolean := p_role in ('coach','clubadmin'); ss jsonb; tp jsonb; tx jsonb; ids uuid[];
begin
  select club_id into c from public.teams where id=p_team;
  select coalesce(jsonb_agg(public.tr_json(s) order by s.day desc nulls last, s.start_time desc nulls last, s.created_at desc),'[]') into ss
    from public.sessions s where s.team_id=p_team and not s.template and (s.published or mgr);
  tp := case when mgr then (select coalesce(jsonb_agg(public.tr_json(s) order by lower(s.title), s.created_at),'[]')
    from public.sessions s where s.template and s.club_id=c) else '[]'::jsonb end;
  select coalesce(jsonb_agg(exercise_id order by added_at),'[]') into tx from public.team_exercises where team_id=p_team;
  select array_agg(distinct x) into ids from (
    select exercise_id x from public.team_exercises where team_id=p_team
    union all
    select (b->>'ref')::uuid from jsonb_array_elements(ss) q, jsonb_array_elements(q->'blocks') b
      where b->>'k'='ex' and b->>'ref' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    union all
    select (b->>'ref')::uuid from jsonb_array_elements(tp) q, jsonb_array_elements(q->'blocks') b
      where b->>'k'='ex' and b->>'ref' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') z;
  return jsonb_build_object('sessions',ss,'templates',tp,'team_ex',tx,
    'exercises',coalesce((select jsonb_agg(public.ex_json(e,true)) from public.exercises e
      where e.id = any(coalesce(ids,'{}')) and (e.club_id=c or e.club_id is null)),'[]'));
end $$;

-- Antal publicerade pass (idag och framåt) som den inloggade inte har öppnat – badgen på Träning
create or replace function public.tr_unseen(p_team uuid) returns int
language sql stable security definer set search_path='' as $$
  select count(*)::int from public.sessions s
  where s.team_id=p_team and s.published and not s.template and auth.uid() is not null
    and (s.day is null or s.day >= (now() at time zone 'Europe/Stockholm')::date)
    and s.created_by is distinct from auth.uid()
    and not exists(select 1 from public.session_views v where v.session_id=s.id and v.user_id=auth.uid())
$$;

-- ---------- RPC ----------
create or replace function public.tr_list(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team);
begin
  if r is null then raise exception 'no_access'; end if;
  return public.tr_data(p_team,r) || jsonb_build_object('role',r,'tnew',public.tr_unseen(p_team));
end $$;

create or replace function public.tr_seen(p_team uuid, p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.team_role(p_team) is null then return; end if;
  insert into public.session_views(session_id,user_id)
    select s.id, auth.uid() from public.sessions s where s.id=p_id and s.team_id=p_team and s.published
  on conflict do nothing;
end $$;

create or replace function public.tr_save(p_team uuid, p_id uuid, p_body jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare c uuid := public.ex_club(p_team); s public.sessions; i uuid; tpl boolean; b jsonb := coalesce(p_body,'{}');
  v_day date; v_start time;
begin
  if jsonb_typeof(b)<>'object' or jsonb_typeof(coalesce(b->'blocks','[]'))<>'array' then raise exception 'bad_body'; end if;
  if jsonb_array_length(coalesce(b->'blocks','[]'))>60 or length(coalesce(b->'blocks','[]')::text)>60000
     or length(coalesce(b->>'place',''))>80 or length(coalesce(b->>'title',''))>80 or length(coalesce(b->>'note',''))>2000 then raise exception 'too_large'; end if;
  begin
    v_day := nullif(b->>'day','')::date; v_start := nullif(b->>'start','')::time;
  exception when others then raise exception 'bad_body';
  end;
  if p_id is null then
    tpl := coalesce((b->>'template')::boolean,false);
    if not tpl and v_day is null then raise exception 'bad_date'; end if;
    if (select count(*) from public.sessions where club_id=c)>=20000 then raise exception 'too_large'; end if;
    insert into public.sessions(club_id,team_id,src_team,created_by,template,published,day,start_time,place,title,note,blocks)
    values(c, case when tpl then null else p_team end, p_team, auth.uid(), tpl,
      not tpl and coalesce((b->>'published')::boolean,false), case when tpl then null else v_day end, v_start,
      btrim(coalesce(b->>'place','')), btrim(coalesce(b->>'title','')), coalesce(b->>'note',''), coalesce(b->'blocks','[]'))
    returning id into i;
  else
    select * into s from public.sessions where id=p_id and club_id=c and (template or team_id=p_team);
    if s.id is null then raise exception 'no_session'; end if;
    if not public.tr_can_edit(s) then raise exception 'not_owner'; end if;
    if not s.template and v_day is null then raise exception 'bad_date'; end if;
    update public.sessions set published = not s.template and coalesce((b->>'published')::boolean,false),
      day = case when s.template then null else v_day end, start_time=v_start,
      place=btrim(coalesce(b->>'place','')), title=btrim(coalesce(b->>'title','')), note=coalesce(b->>'note',''),
      blocks=coalesce(b->'blocks','[]'), updated_at=now()
    where id=p_id returning id into i;
  end if;
  return i;
end $$;

create or replace function public.tr_delete(p_team uuid, p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c uuid := public.ex_club(p_team); s public.sessions;
begin
  select * into s from public.sessions where id=p_id and club_id=c and (template or team_id=p_team);
  if s.id is null then raise exception 'no_session'; end if;
  if not public.tr_can_edit(s) then raise exception 'not_owner'; end if;
  delete from public.sessions where id=p_id;
end $$;

-- Lägg till/ta bort en övning ur banken i Lagets övningar
create or replace function public.tr_team_ex(p_team uuid, p_ex uuid, p_on boolean) returns void
language plpgsql security definer set search_path='' as $$
declare c uuid := public.ex_club(p_team);
begin
  if not exists(select 1 from public.exercises where id=p_ex and (club_id=c or club_id is null)) then raise exception 'no_exercise'; end if;
  if coalesce(p_on,false) then
    if (select count(*) from public.team_exercises where team_id=p_team)>=500 then raise exception 'too_large'; end if;
    insert into public.team_exercises(team_id,exercise_id) values(p_team,p_ex) on conflict do nothing;
  else delete from public.team_exercises where team_id=p_team and exercise_id=p_ex; end if;
end $$;

-- team_playbook får badgen för Träning (tnew)
create or replace function public.team_playbook(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team);
begin
  if r is null then raise exception 'no_access'; end if;
  return jsonb_build_object('role',r,'team',public.team_json(p_team),
    'glossary', case when r in ('coach','clubadmin') then (select c.glossary from public.clubs c join public.teams t on t.club_id=c.id where t.id=p_team) else '' end,
    'pending', case when r in ('coach','clubadmin') then (select count(*) from public.memberships where team_id=p_team and status='pending') else 0 end,
    'vnew', public.videos_unseen(p_team),
    'tnew', public.tr_unseen(p_team),
    'tactics', public.team_tactics(p_team));
end $$;

-- Lagkod: publicerade pass och Lagets övningar i läsläge (ingen badge)
create or replace function public.code_playbook(p_name text, p_pin text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_ip text := coalesce(nullif(split_part(current_setting('request.headers',true)::json->>'x-forwarded-for',',',1),''),'?');
        t public.teams;
begin
  delete from public.code_attempts where at < now()-interval '1 hour';
  if (select count(*) from public.code_attempts a where a.ip=v_ip and a.at > now()-interval '10 minutes') >= 20 then
    return jsonb_build_object('error','rate_limited');
  end if;
  select * into t from public.teams where code_name=public.slugify(p_name);
  if found and (select count(*) from public.code_attempts a where a.team_id=t.id and a.at > now()-interval '1 hour') >= 60 then
    return jsonb_build_object('error','rate_limited');
  end if;
  if not found or not t.youth or t.team_code is null or t.team_code <> btrim(coalesce(p_pin,'')) then
    insert into public.code_attempts(ip,team_id) values (v_ip, t.id);
    return jsonb_build_object('error','bad_code');
  end if;
  return jsonb_build_object('role','view','team',public.team_json(t.id),'glossary','','tactics', public.team_tactics(t.id),
    'training', public.tr_data(t.id,'view'));
end $$;

revoke execute on function public.tr_can_edit(public.sessions), public.tr_json(public.sessions), public.tr_data(uuid,text), public.tr_unseen(uuid) from public, anon, authenticated;
revoke execute on function public.tr_list(uuid), public.tr_seen(uuid,uuid), public.tr_save(uuid,uuid,jsonb), public.tr_delete(uuid,uuid), public.tr_team_ex(uuid,uuid,boolean) from public, anon;
grant execute on function public.tr_list(uuid), public.tr_seen(uuid,uuid), public.tr_save(uuid,uuid,jsonb), public.tr_delete(uuid,uuid), public.tr_team_ex(uuid,uuid,boolean) to authenticated;
