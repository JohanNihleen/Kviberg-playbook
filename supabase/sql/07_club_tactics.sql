-- Klubbens kombinationer (Johan 2026-12-08): en kombination ägs av laget som skapade den och kan publiceras (delas, inte kopieras)
-- i fler lag i samma klubb. Mottagande lag ser den i läsläge och kan göra en egen kopia. Tränare + klubbadmin ser alla lags kombinationer.
create table if not exists public.tactic_shares(
  src_team uuid not null, tactic_id text not null,
  team_id uuid not null references public.teams(id) on delete cascade,
  created_at timestamptz not null default now(), created_by uuid,
  primary key (src_team, tactic_id, team_id),
  foreign key (src_team, tactic_id) references public.tactics(team_id, id) on delete cascade on update cascade,
  check (src_team <> team_id));
create index if not exists tactic_shares_team_idx on public.tactic_shares(team_id);
alter table public.tactic_shares enable row level security;

create or replace function public.is_team_coach(p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(select 1 from public.memberships where team_id=p_team and user_id=auth.uid() and role='coach' and status='active')
$$;

-- lagets egna + publicerade kombinationer; publicerade får ett eget id och src-fält (ursprungslag)
create or replace function public.team_tactics(p_team uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(d order by o, u),'[]') from (
    select x.data d, 0 o, x.updated_at u from public.tactics x where x.team_id=p_team
    union all
    select x.data || jsonb_build_object('id','s'||left(replace(x.team_id::text,'-',''),8)||'-'||x.id,
             'src_team',x.team_id,'src_team_name',t.name,'src_id',x.id), 1, x.updated_at
    from public.tactic_shares s join public.tactics x on x.team_id=s.src_team and x.id=s.tactic_id
    join public.teams t on t.id=x.team_id where s.team_id=p_team) q
$$;
revoke execute on function public.team_tactics(uuid) from public, anon, authenticated;

create or replace function public.team_playbook(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team);
begin
  if r is null then raise exception 'no_access'; end if;
  return jsonb_build_object('role',r,'team',public.team_json(p_team),
    'glossary', case when r in ('coach','clubadmin') then (select c.glossary from public.clubs c join public.teams t on t.club_id=c.id where t.id=p_team) else '' end,
    'pending', case when r in ('coach','clubadmin') then (select count(*) from public.memberships where team_id=p_team and status='pending') else 0 end,
    'tactics', public.team_tactics(p_team));
end $$;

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
  return jsonb_build_object('role','view','team',public.team_json(t.id),'glossary','','tactics', public.team_tactics(t.id));
end $$;

-- alla lags kombinationer i klubben (tränare i klubben + klubbadmin)
create or replace function public.club_tactics(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare adm boolean := public.is_club_admin(p_club);
begin
  if not (adm or exists(select 1 from public.memberships m join public.teams t on t.id=m.team_id
          where t.club_id=p_club and m.user_id=auth.uid() and m.role='coach' and m.status='active')) then raise exception 'no_access'; end if;
  return jsonb_build_object('club',(select jsonb_build_object('id',id,'name',name) from public.clubs where id=p_club),'is_admin',adm,
    'teams', coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'coach',public.is_team_coach(t.id),'can_publish',adm or public.is_team_coach(t.id)) order by t.name)
      from public.teams t where t.club_id=p_club),'[]'),
    'tactics', coalesce((select jsonb_agg(jsonb_build_object('team_id',x.team_id,'team_name',t.name,'updated_at',x.updated_at,
        'can_share', adm or public.is_team_coach(x.team_id),
        'shared_to', coalesce((select jsonb_agg(s.team_id) from public.tactic_shares s where s.src_team=x.team_id and s.tactic_id=x.id),'[]'),
        'data', x.data) order by t.name, x.data->>'name')
      from public.tactics x join public.teams t on t.id=x.team_id where t.club_id=p_club),'[]'));
end $$;

-- publicera / avpublicera en kombination i ett annat lag i samma klubb
create or replace function public.tactic_publish(p_src_team uuid, p_id text, p_team uuid, p_on boolean) returns void
language plpgsql security definer set search_path='' as $$
declare c1 uuid := (select club_id from public.teams where id=p_src_team); c2 uuid := (select club_id from public.teams where id=p_team);
        adm boolean;
begin
  if c1 is null or c1 is distinct from c2 or p_src_team=p_team then raise exception 'bad_team'; end if;
  if not exists(select 1 from public.tactics where team_id=p_src_team and id=p_id) then raise exception 'no_tactic'; end if;
  adm := public.is_club_admin(c1);
  if p_on then
    if not (adm or (public.is_team_coach(p_src_team) and public.is_team_coach(p_team))) then raise exception 'not_coach' using errcode='28000'; end if;
    insert into public.tactic_shares(src_team,tactic_id,team_id,created_by) values (p_src_team,p_id,p_team,auth.uid()) on conflict do nothing;
  else
    if not (adm or public.is_team_coach(p_src_team) or public.is_team_coach(p_team)) then raise exception 'not_coach' using errcode='28000'; end if;
    delete from public.tactic_shares where src_team=p_src_team and tactic_id=p_id and team_id=p_team;
  end if;
end $$;
