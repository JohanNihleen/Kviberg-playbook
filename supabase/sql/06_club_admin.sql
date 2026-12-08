-- Klubben-sidan för klubbadmin (2026-12-08): lag (skapa/byt namn/ta bort), klubbadmins (länk 7 dagar, ta bort), personer i klubben.
alter table public.clubs add column if not exists admin_token text unique;
alter table public.clubs add column if not exists admin_token_expires timestamptz;

create or replace function public.club_admin_info(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c public.clubs;
begin
  if not public.is_club_admin(p_club) then raise exception 'not_clubadmin'; end if;
  select * into c from public.clubs where id=p_club;
  return jsonb_build_object(
    'club', jsonb_build_object('id',c.id,'name',c.name,'color',c.color,'logo_url',c.logo_url),
    'admin_token', case when c.admin_token_expires>now() then c.admin_token end,
    'admin_token_expires', case when c.admin_token_expires>now() then c.admin_token_expires end,
    'teams', coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'youth',t.youth,
        'players',(select count(*) from public.memberships m where m.team_id=t.id and m.role='player' and m.status='active'),
        'coaches',(select count(*) from public.memberships m where m.team_id=t.id and m.role='coach' and m.status='active'),
        'pending',(select count(*) from public.memberships m where m.team_id=t.id and m.status='pending'),
        'tactics',(select count(*) from public.tactics x where x.team_id=t.id)) order by t.name)
      from public.teams t where t.club_id=p_club),'[]'),
    'admins', coalesce((select jsonb_agg(jsonb_build_object('user_id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) order by p.first_name,p.last_name)
      from public.club_admins a join public.profiles p on p.id=a.user_id where a.club_id=p_club),'[]'),
    'people', coalesce((select jsonb_agg(x order by x->>'first_name', x->>'last_name') from (
        select jsonb_build_object('user_id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
          'teams',jsonb_agg(jsonb_build_object('team_id',t.id,'team',t.name,'role',m.role,'status',m.status) order by t.name)) x
        from public.memberships m join public.teams t on t.id=m.team_id join public.profiles p on p.id=m.user_id
        where t.club_id=p_club group by p.id) s),'[]'));
end $$;

create or replace function public.team_rename(p_team uuid, p_name text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_club_admin((select club_id from public.teams where id=p_team)) then raise exception 'not_clubadmin'; end if;
  if length(btrim(coalesce(p_name,''))) not between 1 and 60 then raise exception 'bad_name'; end if;
  update public.teams set name=btrim(p_name) where id=p_team;
end $$;

create or replace function public.team_delete(p_team uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_club_admin((select club_id from public.teams where id=p_team)) then raise exception 'not_clubadmin'; end if;
  delete from public.teams where id=p_team;
end $$;

create or replace function public.club_link_admin(p_club uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare k text := encode(extensions.gen_random_bytes(12),'hex'); e timestamptz := now()+interval '7 days';
begin
  if not public.is_club_admin(p_club) then raise exception 'not_clubadmin'; end if;
  update public.clubs set admin_token=k, admin_token_expires=e where id=p_club;
  return jsonb_build_object('token',k,'expires',e);
end $$;

create or replace function public.club_admin_remove(p_club uuid, p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_club_admin(p_club) then raise exception 'not_clubadmin'; end if;
  if (select count(*) from public.club_admins where club_id=p_club and user_id<>p_user) = 0 then raise exception 'last_admin'; end if;
  delete from public.club_admins where club_id=p_club and user_id=p_user;
end $$;

-- lägg till någon som redan finns i klubben i ett (annat) lag i klubben
create or replace function public.club_member_add(p_team uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path='' as $$
declare cid uuid := (select club_id from public.teams where id=p_team);
begin
  if not public.is_club_admin(cid) then raise exception 'not_clubadmin'; end if;
  if p_role not in ('player','coach') then raise exception 'bad_role'; end if;
  if not (exists(select 1 from public.memberships m join public.teams t on t.id=m.team_id where t.club_id=cid and m.user_id=p_user)
          or exists(select 1 from public.club_admins where club_id=cid and user_id=p_user)) then raise exception 'not_in_club'; end if;
  insert into public.memberships(team_id,user_id,role,status) values (p_team,p_user,p_role,'active')
  on conflict (team_id,user_id) do update set role=excluded.role, status='active';
end $$;

-- inbjudningslänkar: spelare, tränare eller klubbadmin
create or replace function public.join_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare t public.teams; c public.clubs; k text;
begin
  select * into t from public.teams where player_token=p_token;
  if found then k:='player';
  else select * into t from public.teams where coach_token=p_token; if found then k:='coach'; end if;
  end if;
  if k is null then
    select * into c from public.clubs where admin_token=p_token;
    if not found then return jsonb_build_object('error','bad_link'); end if;
    if c.admin_token_expires<=now() then return jsonb_build_object('error','expired'); end if;
    return jsonb_build_object('kind','clubadmin','club_id',c.id,'club_name',c.name,'name',c.name,'color',c.color,'logo_url',c.logo_url);
  end if;
  if k='coach' and t.coach_token_expires<=now() then return jsonb_build_object('error','expired'); end if;
  return public.team_json(t.id) || jsonb_build_object('kind',k);
end $$;

create or replace function public.join_team(p_token text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare t public.teams; c public.clubs; k text; m public.memberships;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into t from public.teams where player_token=p_token;
  if found then k:='player';
  else select * into t from public.teams where coach_token=p_token and coach_token_expires>now(); if found then k:='coach'; end if;
  end if;
  if k is null then
    select * into c from public.clubs where admin_token=p_token and admin_token_expires>now();
    if not found then return jsonb_build_object('error','bad_link'); end if;
    insert into public.club_admins(club_id,user_id) values (c.id,auth.uid()) on conflict do nothing;
    return jsonb_build_object('kind','clubadmin','club_id',c.id,'club_name',c.name,'name',c.name);
  end if;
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

-- klubbadmins ser också varandras profilbilder
create or replace function public.can_see_user(p_owner text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and (
    p_owner = auth.uid()::text
    or public.is_platform_admin()
    or exists(select 1 from public.memberships o join public.memberships me on me.team_id=o.team_id
              where o.user_id::text=p_owner and me.user_id=auth.uid() and me.status='active')
    or exists(select 1 from public.memberships o join public.teams t on t.id=o.team_id
              join public.club_admins a on a.club_id=t.club_id
              where o.user_id::text=p_owner and a.user_id=auth.uid())
    or exists(select 1 from public.club_admins o join public.club_admins a on a.club_id=o.club_id
              where o.user_id::text=p_owner and a.user_id=auth.uid()))
$$;
