-- 11: Övningsbank steg 1 – övningar i klubbens bank (club_id null = framtida gemensam e-Playbook-bank).
-- data = {desc,cats[],levels[],pmin,pmax,min,equip,syfte,org,genomf,coach,vari,tags[]}, anim = animerad uppställning (se src/ex.js).
create table if not exists public.exercises(
  id uuid primary key default gen_random_uuid(),
  club_id uuid references public.clubs(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  name text not null check (length(name) between 1 and 80),
  data jsonb not null default '{}' check (jsonb_typeof(data)='object' and length(data::text)<=40000),
  anim jsonb not null default '{}' check (jsonb_typeof(anim)='object' and length(anim::text)<=80000),
  draft boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create index if not exists exercises_club_idx on public.exercises(club_id);
alter table public.exercises enable row level security;

-- får den inloggade ändra övningen? skaparen, tränare i laget som skapade den, klubbadmin
create or replace function public.ex_can_edit(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.exercises e where e.id=p_id and auth.uid() is not null and (
    e.created_by=auth.uid()
    or (e.team_id is not null and public.team_role(e.team_id)='coach')
    or (e.club_id is not null and public.is_club_admin(e.club_id))
    or (e.club_id is null and public.is_platform_admin())))
$$;

-- tränare/klubbadmin i laget → lagets klubb (annars fel)
create or replace function public.ex_club(p_team uuid) returns uuid
language plpgsql stable security definer set search_path='' as $$
declare c uuid;
begin
  if coalesce(public.team_role(p_team),'') not in ('coach','clubadmin') then raise exception 'not_coach'; end if;
  select club_id into c from public.teams where id=p_team;
  return c;
end $$;

create or replace function public.ex_json(e public.exercises, p_anim boolean) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',e.id,'name',e.name,'data',e.data,'draft',e.draft,'club_id',e.club_id,'team_id',e.team_id,
    'team_name',(select name from public.teams where id=e.team_id),
    'by',(select trim(first_name||' '||last_name) from public.profiles where id=e.created_by),
    'mine',e.created_by=auth.uid(),'can_edit',public.ex_can_edit(e.id),'updated_at',e.updated_at)
    || case when p_anim then jsonb_build_object('anim',e.anim) else '{}'::jsonb end
$$;

create or replace function public.ex_list(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c uuid := public.ex_club(p_team);
begin
  return jsonb_build_object('club_id',c,'exercises',coalesce((select jsonb_agg(public.ex_json(e,true) order by lower(e.name))
    from public.exercises e where e.club_id=c or e.club_id is null),'[]'));
end $$;

create or replace function public.ex_get(p_team uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c uuid := public.ex_club(p_team); e public.exercises;
begin
  select * into e from public.exercises where id=p_id and (club_id=c or club_id is null);
  if e.id is null then raise exception 'no_exercise'; end if;
  return public.ex_json(e,true);
end $$;

create or replace function public.ex_save(p_team uuid, p_id uuid, p_name text, p_data jsonb, p_anim jsonb, p_draft boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare c uuid := public.ex_club(p_team); i uuid;
begin
  p_name := trim(coalesce(p_name,''));
  if length(p_name)=0 then raise exception 'bad_name'; end if;
  if length(p_name)>80 or length(coalesce(p_data,'{}')::text)>40000 or length(coalesce(p_anim,'{}')::text)>80000 then raise exception 'too_large'; end if;
  if jsonb_typeof(coalesce(p_data,'{}'))<>'object' or jsonb_typeof(coalesce(p_anim,'{}'))<>'object' then raise exception 'bad_body'; end if;
  if p_id is null then
    if (select count(*) from public.exercises where club_id=c)>=3000 then raise exception 'too_large'; end if;
    insert into public.exercises(club_id,team_id,created_by,name,data,anim,draft)
    values(c,p_team,auth.uid(),p_name,coalesce(p_data,'{}'),coalesce(p_anim,'{}'),coalesce(p_draft,false)) returning id into i;
  else
    if not exists(select 1 from public.exercises where id=p_id and club_id=c) then raise exception 'no_exercise'; end if;
    if not public.ex_can_edit(p_id) then raise exception 'not_owner'; end if;
    update public.exercises set name=p_name, data=coalesce(p_data,'{}'), anim=coalesce(p_anim,'{}'), draft=coalesce(p_draft,false), updated_at=now()
    where id=p_id returning id into i;
  end if;
  return i;
end $$;

create or replace function public.ex_delete(p_team uuid, p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c uuid := public.ex_club(p_team);
begin
  if not exists(select 1 from public.exercises where id=p_id and club_id=c) then raise exception 'no_exercise'; end if;
  if not public.ex_can_edit(p_id) then raise exception 'not_owner'; end if;
  delete from public.exercises where id=p_id;
end $$;

revoke execute on function public.ex_can_edit(uuid), public.ex_club(uuid), public.ex_json(public.exercises,boolean) from public, anon, authenticated;
revoke execute on function public.ex_list(uuid), public.ex_get(uuid,uuid), public.ex_save(uuid,uuid,text,jsonb,jsonb,boolean), public.ex_delete(uuid,uuid) from public, anon;
grant execute on function public.ex_list(uuid), public.ex_get(uuid,uuid), public.ex_save(uuid,uuid,text,jsonb,jsonb,boolean), public.ex_delete(uuid,uuid) to authenticated;
