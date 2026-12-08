-- Lagkod = lagnamn (unikt, t.ex. kviberg-p12) + fyrsiffrig PIN (Johan 2026-12-08). Bara ungdomslag (U13 eller yngre).
alter table public.teams add column if not exists code_name text;
alter table public.teams drop constraint if exists teams_team_code_key;
alter table public.teams drop constraint if exists teams_code_name_key;
alter table public.teams add constraint teams_code_name_key unique (code_name);
alter table public.teams drop constraint if exists teams_code_name_fmt;
alter table public.teams add constraint teams_code_name_fmt check (code_name is null or code_name ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(code_name) between 3 and 40);
update public.teams set team_code=null;  -- gamla 6-teckenskoder gäller inte längre
alter table public.code_attempts add column if not exists team_id uuid;

create or replace function public.slugify(p text) returns text language sql immutable set search_path='' as $$
  select trim(both '-' from regexp_replace(translate(lower(coalesce(p,'')),'åäöéèüæø','aaoeeuao'),'[^a-z0-9]+','-','g'))
$$;

-- unikt standardnamn: första ordet i klubbnamnet + lagnamnet, t.ex. "kviberg-p12"
create or replace function public.team_default_code_name(p_team uuid) returns text
language plpgsql security definer set search_path='' as $$
declare base text; n text; i int := 1; cl text;
begin
  select c.name, t.name into cl, n from public.teams t join public.clubs c on c.id=t.club_id where t.id=p_team;
  base := left(public.slugify(split_part(regexp_replace(cl,'(?i)^(if|ik|hk|bk|ifk|sk)\s+',''),' ',1)) || '-' || public.slugify(n), 36);
  base := trim(both '-' from base);
  if length(base) < 3 then base := base || '-lag'; end if;
  n := base;
  while exists(select 1 from public.teams where code_name=n and id<>p_team) loop i := i+1; n := base || '-' || i; end loop;
  return n;
end $$;
revoke execute on function public.team_default_code_name(uuid) from public, anon, authenticated;

create or replace function public.team_youth_set(p_team uuid, p_on boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if public.team_role(p_team) not in ('coach','clubadmin') or public.team_role(p_team) is null then raise exception 'no_access'; end if;
  update public.teams set youth=coalesce(p_on,false), team_code=case when coalesce(p_on,false) then team_code end where id=p_team;
end $$;

-- slår på/byter PIN (4 siffror); ger laget ett lagnamn om det saknas
create or replace function public.team_code_set(p_team uuid, p_on boolean) returns text
language plpgsql security definer set search_path='' as $$
declare c text;
begin
  if public.team_role(p_team) not in ('coach','clubadmin') or public.team_role(p_team) is null then raise exception 'no_access'; end if;
  if not p_on then update public.teams set team_code=null where id=p_team; return null; end if;
  if not (select youth from public.teams where id=p_team) then raise exception 'not_youth'; end if;
  loop
    c := lpad((floor(random()*10000))::int::text, 4, '0');
    exit when c not in ('0000','1111','2222','3333','4444','5555','6666','7777','8888','9999','1234','4321','0123','9876')
      and c is distinct from (select team_code from public.teams where id=p_team);
  end loop;
  update public.teams set team_code=c, code_name=coalesce(code_name, public.team_default_code_name(p_team)) where id=p_team;
  return c;
end $$;

create or replace function public.team_code_name_set(p_team uuid, p_name text) returns text
language plpgsql security definer set search_path='' as $$
declare n text := public.slugify(p_name);
begin
  if public.team_role(p_team) not in ('coach','clubadmin') or public.team_role(p_team) is null then raise exception 'no_access'; end if;
  if length(n) not between 3 and 40 then raise exception 'bad_code_name'; end if;
  if exists(select 1 from public.teams where code_name=n and id<>p_team) then raise exception 'name_taken'; end if;
  update public.teams set code_name=n where id=p_team;
  return n;
end $$;

drop function if exists public.code_playbook(text);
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
  return jsonb_build_object('role','view','team',public.team_json(t.id),'glossary','',
    'tactics', coalesce((select jsonb_agg(data order by updated_at) from public.tactics where team_id=t.id),'[]'));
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
    'code_name',coalesce(t.code_name, case when t.youth then public.team_default_code_name(p_team) end),
    'team_code',t.team_code,
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'first_name',p.first_name,'last_name',p.last_name,
        'avatar_path',p.avatar_path,'role',m.role,'status',m.status,'number',m.number,'position',m.position,'created_at',m.created_at)
        order by m.status desc, m.role, m.number nulls last, p.first_name)
      from public.memberships m join public.profiles p on p.id=m.user_id where m.team_id=p_team),'[]'));
end $$;
