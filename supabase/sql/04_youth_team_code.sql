-- Lagkod (läsläge utan konto) bara för ungdomslag, U13 eller yngre (Johan 2026-12-08).
alter table public.teams add column if not exists youth boolean not null default false;
update public.teams set team_code=null where not youth;
alter table public.teams drop constraint if exists teams_code_youth;
alter table public.teams add constraint teams_code_youth check (team_code is null or youth);

create or replace function public.team_youth_set(p_team uuid, p_on boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.team_role(p_team) not in ('coach','clubadmin') or public.team_role(p_team) is null then raise exception 'no_access'; end if;
  update public.teams set youth=coalesce(p_on,false), team_code=case when coalesce(p_on,false) then team_code end where id=p_team;
end $$;

create or replace function public.team_code_set(p_team uuid, p_on boolean) returns text
language plpgsql security definer set search_path='' as $$
declare c text; alpha text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; i int;
begin
  if public.team_role(p_team) not in ('coach','clubadmin') or public.team_role(p_team) is null then raise exception 'no_access'; end if;
  if not p_on then update public.teams set team_code=null where id=p_team; return null; end if;
  if not (select youth from public.teams where id=p_team) then raise exception 'not_youth'; end if;
  loop
    c := '';
    for i in 1..6 loop c := c || substr(alpha, 1+floor(random()*length(alpha))::int, 1); end loop;
    exit when not exists(select 1 from public.teams where upper(team_code)=c);
  end loop;
  update public.teams set team_code=c where id=p_team;
  return c;
end $$;

create or replace function public.code_playbook(p_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare v_ip text := coalesce(nullif(split_part(current_setting('request.headers',true)::json->>'x-forwarded-for',',',1),''),'?');
        tid uuid;
begin
  delete from public.code_attempts where at < now()-interval '1 hour';
  if (select count(*) from public.code_attempts where code_attempts.ip=v_ip and at > now()-interval '10 minutes') >= 20 then
    return jsonb_build_object('error','rate_limited');
  end if;
  select id into tid from public.teams where youth and team_code is not null and upper(team_code)=upper(btrim(coalesce(p_code,'')));
  if tid is null then
    insert into public.code_attempts(ip) values (v_ip);
    return jsonb_build_object('error','bad_code');
  end if;
  return jsonb_build_object('role','view','team',public.team_json(tid),'glossary','',
    'tactics', coalesce((select jsonb_agg(data order by updated_at) from public.tactics where team_id=tid),'[]'));
end $$;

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
    'youth',t.youth,
    'team_code',t.team_code,
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'first_name',p.first_name,'last_name',p.last_name,
        'avatar_path',p.avatar_path,'role',m.role,'status',m.status,'number',m.number,'position',m.position,'created_at',m.created_at)
        order by m.status desc, m.role, m.number nulls last, p.first_name)
      from public.memberships m join public.profiles p on p.id=m.user_id where m.team_id=p_team),'[]'));
end $$;
