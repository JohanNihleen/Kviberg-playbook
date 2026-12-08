-- e-Playbook konton fas 1: hjälpfunktioner, triggers och RPC:er.
-- All dataåtkomst går via dessa SECURITY DEFINER-funktioner; tabellerna har RLS utan policys.

-- ---------- hjälp ----------
create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.platform_admins where user_id=auth.uid())
$$;

-- 'coach' > 'clubadmin' > 'player' > null
create or replace function public.team_role(p_team uuid) returns text
language sql stable security definer set search_path='' as $$
  select case
    when auth.uid() is null then null
    when exists(select 1 from public.memberships m where m.team_id=p_team and m.user_id=auth.uid() and m.status='active' and m.role='coach') then 'coach'
    when exists(select 1 from public.teams t join public.club_admins a on a.club_id=t.club_id where t.id=p_team and a.user_id=auth.uid())
      or (public.is_platform_admin() and exists(select 1 from public.teams where id=p_team)) then 'clubadmin'
    when exists(select 1 from public.memberships m where m.team_id=p_team and m.user_id=auth.uid() and m.status='active') then 'player'
  end
$$;

create or replace function public.is_club_admin(p_club uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (public.is_platform_admin()
    or exists(select 1 from public.club_admins where club_id=p_club and user_id=auth.uid()))
$$;

-- får den inloggade se den här personens profilbild?
create or replace function public.can_see_user(p_owner text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    p_owner = auth.uid()::text
    or public.is_platform_admin()
    or exists(select 1 from public.memberships o join public.memberships me on me.team_id=o.team_id
              where o.user_id::text=p_owner and me.user_id=auth.uid() and me.status='active')
    or exists(select 1 from public.memberships o join public.teams t on t.id=o.team_id
              join public.club_admins a on a.club_id=t.club_id
              where o.user_id::text=p_owner and a.user_id=auth.uid()))
$$;

create or replace function public.team_json(p_team uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',t.id,'name',t.name,'club_id',c.id,'club_name',c.name,'color',c.color,'logo_url',c.logo_url)
  from public.teams t join public.clubs c on c.id=t.club_id where t.id=p_team
$$;

-- ---------- nya konton och förhandstilldelade roller ----------
create or replace function public.apply_grants(p_uid uuid, p_email text) returns void
language plpgsql security definer set search_path='' as $$
declare g record;
begin
  for g in select * from public.pending_grants where lower(email)=lower(p_email) loop
    if g.role='platform_admin' then insert into public.platform_admins values (p_uid) on conflict do nothing;
    elsif g.role='club_admin' then insert into public.club_admins values (g.club_id,p_uid) on conflict do nothing;
    elsif g.team_id is not null then
      insert into public.memberships(team_id,user_id,role,status) values (g.team_id,p_uid,g.role,'active')
      on conflict (team_id,user_id) do update set role=excluded.role, status='active';
    end if;
  end loop;
  delete from public.pending_grants where lower(email)=lower(p_email);
end $$;

create or replace function public.on_auth_user() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='INSERT' then
    insert into public.profiles(id,first_name,last_name)
    values (new.id, left(btrim(coalesce(new.raw_user_meta_data->>'first_name','')),60),
                    left(btrim(coalesce(new.raw_user_meta_data->>'last_name','')),60))
    on conflict do nothing;
  end if;
  if new.email_confirmed_at is not null and (tg_op='INSERT' or old.email_confirmed_at is null) then
    perform public.apply_grants(new.id, new.email);
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user on auth.users;
create trigger on_auth_user after insert or update of email_confirmed_at on auth.users
  for each row execute function public.on_auth_user();

-- ---------- jag ----------
create or replace function public.me() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid := auth.uid(); r jsonb;
begin
  if u is null then raise exception 'not_signed_in'; end if;
  with ids as (
    select team_id from public.memberships where user_id=u
    union select t.id from public.teams t join public.club_admins a on a.club_id=t.club_id where a.user_id=u
    union select id from public.teams where public.is_platform_admin()
  )
  select jsonb_build_object(
    'profile', (select jsonb_build_object('id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
                  'email',(select email from auth.users where id=u)) from public.profiles p where p.id=u),
    'platform_admin', public.is_platform_admin(),
    'admin_clubs', coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) order by c.name) from public.clubs c where public.is_club_admin(c.id)),'[]'),
    'teams', coalesce((select jsonb_agg(public.team_json(i.team_id) || jsonb_build_object(
        'role', coalesce(public.team_role(i.team_id), m.role),
        'status', case when public.team_role(i.team_id) is not null then 'active' else coalesce(m.status,'pending') end,
        'number', m.number, 'position', m.position, 'member', m.user_id is not null)
        order by c.name, t.name)
      from ids i join public.teams t on t.id=i.team_id join public.clubs c on c.id=t.club_id
      left join public.memberships m on m.team_id=i.team_id and m.user_id=u),'[]'))
  into r;
  return r;
end $$;

create or replace function public.profile_save(p_first text, p_last text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if length(btrim(coalesce(p_first,'')))=0 then raise exception 'bad_name'; end if;
  update public.profiles set first_name=left(btrim(p_first),60), last_name=left(btrim(coalesce(p_last,'')),60) where id=auth.uid();
end $$;

create or replace function public.avatar_set(p_path text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_path is not null and (p_path not like auth.uid()::text||'/%' or length(p_path)>200) then raise exception 'bad_path'; end if;
  update public.profiles set avatar_path=p_path where id=auth.uid();
end $$;

create or replace function public.my_membership_save(p_team uuid, p_number int, p_position text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  update public.memberships set number=p_number, position=nullif(p_position,'')
  where team_id=p_team and user_id=auth.uid();
  if not found then raise exception 'no_access'; end if;
end $$;

create or replace function public.team_leave(p_team uuid) returns void
language sql security definer set search_path='' as $$
  delete from public.memberships where team_id=p_team and user_id=auth.uid()
$$;

create or replace function public.account_delete() returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id=auth.uid();
end $$;

-- ---------- playbook ----------
create or replace function public.team_playbook(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team);
begin
  if r is null then raise exception 'no_access'; end if;
  return jsonb_build_object('role',r,'team',public.team_json(p_team),
    'glossary', case when r in ('coach','clubadmin') then (select c.glossary from public.clubs c join public.teams t on t.club_id=c.id where t.id=p_team) else '' end,
    'pending', case when r in ('coach','clubadmin') then (select count(*) from public.memberships where team_id=p_team and status='pending') else 0 end,
    'tactics', coalesce((select jsonb_agg(data order by updated_at) from public.tactics where team_id=p_team),'[]'));
end $$;

-- lagkod (läsläge utan konto). Returnerar {error} i stället för att kasta, så att försöket loggas.
create or replace function public.code_playbook(p_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_ip text := coalesce(nullif(split_part(current_setting('request.headers',true)::json->>'x-forwarded-for',',',1),''),'?');
        tid uuid;
begin
  delete from public.code_attempts where at < now()-interval '1 hour';
  if (select count(*) from public.code_attempts where code_attempts.ip=v_ip and at > now()-interval '10 minutes') >= 20 then
    return jsonb_build_object('error','rate_limited');
  end if;
  select id into tid from public.teams where team_code is not null and upper(team_code)=upper(btrim(coalesce(p_code,'')));
  if tid is null then
    insert into public.code_attempts(ip) values (v_ip);
    return jsonb_build_object('error','bad_code');
  end if;
  return jsonb_build_object('role','view','team',public.team_json(tid),'glossary','',
    'tactics', coalesce((select jsonb_agg(data order by updated_at) from public.tactics where team_id=tid),'[]'));
end $$;

create or replace function public.tactic_save(p_team uuid, p_tactic jsonb) returns timestamptz
language plpgsql security definer set search_path='' as $$
declare tid text := p_tactic->>'id'; ts timestamptz := now();
begin
  if public.team_role(p_team) is distinct from 'coach' then raise exception 'not_coach' using errcode='28000'; end if;
  if tid is null or length(tid)=0 or length(tid)>80 then raise exception 'bad_tactic'; end if;
  if pg_column_size(p_tactic) > 500000 then raise exception 'too_large'; end if;
  insert into public.tactics(team_id,id,data,updated_at) values (p_team,tid,p_tactic,ts)
  on conflict (team_id,id) do update set data=excluded.data;
  return ts;
end $$;

create or replace function public.tactic_delete(p_team uuid, p_id text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.team_role(p_team) is distinct from 'coach' then raise exception 'not_coach' using errcode='28000'; end if;
  delete from public.tactics where team_id=p_team and id=p_id;
end $$;

create or replace function public.glossary_save(p_club uuid, p_text text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not (public.is_club_admin(p_club) or exists(select 1 from public.memberships m join public.teams t on t.id=m.team_id
          where t.club_id=p_club and m.user_id=auth.uid() and m.role='coach' and m.status='active')) then
    raise exception 'not_coach' using errcode='28000'; end if;
  if length(p_text) > 100000 then raise exception 'too_large'; end if;
  update public.clubs set glossary=coalesce(p_text,'') where id=p_club;
end $$;

-- ---------- lagadministration (tränare + klubbadmin) ----------
create or replace function public.team_admin(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team); t public.teams;
begin
  if r not in ('coach','clubadmin') or r is null then raise exception 'no_access'; end if;
  select * into t from public.teams where id=p_team;
  return jsonb_build_object('role',r,'team',public.team_json(p_team),
    'player_token',t.player_token,
    'coach_token', case when r='clubadmin' and t.coach_token_expires>now() then t.coach_token end,
    'coach_token_expires', case when r='clubadmin' and t.coach_token_expires>now() then t.coach_token_expires end,
    'team_code',t.team_code,
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'first_name',p.first_name,'last_name',p.last_name,
        'avatar_path',p.avatar_path,'role',m.role,'status',m.status,'number',m.number,'position',m.position,'created_at',m.created_at)
        order by m.status desc, m.role, m.number nulls last, p.first_name)
      from public.memberships m join public.profiles p on p.id=m.user_id where m.team_id=p_team),'[]'));
end $$;

create or replace function public.member_set(p_team uuid, p_user uuid, p_status text default null, p_role text default null,
  p_number int default null, p_position text default null, p_set_numpos boolean default false) returns void
language plpgsql security definer set search_path='' as $$
declare r text := public.team_role(p_team); m public.memberships;
begin
  if r is null or r not in ('coach','clubadmin') then raise exception 'no_access'; end if;
  select * into m from public.memberships where team_id=p_team and user_id=p_user;
  if not found then raise exception 'no_member'; end if;
  if m.role='coach' and r<>'clubadmin' and p_user<>auth.uid() then raise exception 'not_clubadmin'; end if;
  if p_role is not null and p_role<>m.role and r<>'clubadmin' then raise exception 'not_clubadmin'; end if;
  update public.memberships set
    status=coalesce(p_status,status), role=coalesce(p_role,role),
    number=case when p_set_numpos then p_number else number end,
    position=case when p_set_numpos then nullif(p_position,'') else position end
  where team_id=p_team and user_id=p_user;
end $$;

create or replace function public.member_remove(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r text := public.team_role(p_team); mr text;
begin
  if r is null or r not in ('coach','clubadmin') then raise exception 'no_access'; end if;
  select role into mr from public.memberships where team_id=p_team and user_id=p_user;
  if mr='coach' and r<>'clubadmin' and p_user<>auth.uid() then raise exception 'not_clubadmin'; end if;
  delete from public.memberships where team_id=p_team and user_id=p_user;
end $$;

create or replace function public.team_link_player(p_team uuid) returns text
language plpgsql security definer set search_path='' as $$
declare k text := encode(extensions.gen_random_bytes(12),'hex');
begin
  if public.team_role(p_team) not in ('coach','clubadmin') or public.team_role(p_team) is null then raise exception 'no_access'; end if;
  update public.teams set player_token=k where id=p_team;
  return k;
end $$;

create or replace function public.team_link_coach(p_team uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare k text := encode(extensions.gen_random_bytes(12),'hex'); e timestamptz := now()+interval '7 days';
begin
  if public.team_role(p_team) is distinct from 'clubadmin' then raise exception 'not_clubadmin'; end if;
  update public.teams set coach_token=k, coach_token_expires=e where id=p_team;
  return jsonb_build_object('token',k,'expires',e);
end $$;

create or replace function public.team_code_set(p_team uuid, p_on boolean) returns text
language plpgsql security definer set search_path='' as $$
declare c text; alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if public.team_role(p_team) not in ('coach','clubadmin') or public.team_role(p_team) is null then raise exception 'no_access'; end if;
  if not p_on then update public.teams set team_code=null where id=p_team; return null; end if;
  loop
    c := '';
    for i in 1..6 loop c := c || substr(alpha, 1+floor(random()*length(alpha))::int, 1); end loop;
    exit when not exists(select 1 from public.teams where upper(team_code)=c);
  end loop;
  update public.teams set team_code=c where id=p_team;
  return c;
end $$;

create or replace function public.team_create(p_club uuid, p_name text) returns uuid
language plpgsql security definer set search_path='' as $$
declare i uuid;
begin
  if not public.is_club_admin(p_club) then raise exception 'not_clubadmin'; end if;
  if length(btrim(coalesce(p_name,''))) not between 1 and 60 then raise exception 'bad_name'; end if;
  insert into public.teams(club_id,name) values (p_club,btrim(p_name)) returning id into i;
  return i;
end $$;

-- ---------- inbjudningslänkar ----------
create or replace function public.join_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare t public.teams; k text;
begin
  select * into t from public.teams where player_token=p_token;
  if found then k:='player';
  else select * into t from public.teams where coach_token=p_token; if found then k:='coach'; end if;
  end if;
  if k is null then return jsonb_build_object('error','bad_link'); end if;
  if k='coach' and t.coach_token_expires<=now() then return jsonb_build_object('error','expired'); end if;
  return public.team_json(t.id) || jsonb_build_object('kind',k);
end $$;

create or replace function public.join_team(p_token text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.teams; k text; m public.memberships;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into t from public.teams where player_token=p_token;
  if found then k:='player';
  else select * into t from public.teams where coach_token=p_token and coach_token_expires>now(); if found then k:='coach'; end if;
  end if;
  if k is null then return jsonb_build_object('error','bad_link'); end if;
  select * into m from public.memberships where team_id=t.id and user_id=auth.uid();
  if k='coach' then
    insert into public.memberships(team_id,user_id,role,status) values (t.id,auth.uid(),'coach','active')
    on conflict (team_id,user_id) do update set role='coach', status='active';
  elsif m.user_id is null then
    insert into public.memberships(team_id,user_id,role,status) values (t.id,auth.uid(),'player','pending');
  end if;
  select * into m from public.memberships where team_id=t.id and user_id=auth.uid();
  return public.team_json(t.id) || jsonb_build_object('kind',k,'role',m.role,'status',m.status);
end $$;

-- ---------- Playbook AI-kvot ----------
create or replace function public.ai_begin(p_team uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_cid uuid; v_q int; v_n int; v_mo date := date_trunc('month',now())::date;
begin
  if public.team_role(p_team) is distinct from 'coach' then return jsonb_build_object('error','not_coach'); end if;
  select club_id into v_cid from public.teams where id=p_team;
  select ai_quota into v_q from public.clubs where id=v_cid;
  insert into public.ai_usage(club_id,month,n) values (v_cid,v_mo,0) on conflict do nothing;
  update public.ai_usage u set n=u.n+1 where u.club_id=v_cid and u.month=v_mo and u.n<v_q returning u.n into v_n;
  if v_n is null then return jsonb_build_object('error','quota','quota',v_q); end if;
  return jsonb_build_object('ok',true,'used',v_n,'quota',v_q);
end $$;

create or replace function public.ai_refund(p_team uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.team_role(p_team) is distinct from 'coach' then return; end if;
  update public.ai_usage set n=greatest(n-1,0)
  where club_id=(select club_id from public.teams where id=p_team) and month=date_trunc('month',now())::date;
end $$;

-- ---------- rättigheter ----------
revoke execute on function public.apply_grants(uuid,text), public.on_auth_user(), public.team_json(uuid) from public, anon, authenticated;
