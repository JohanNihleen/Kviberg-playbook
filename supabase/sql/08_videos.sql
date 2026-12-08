-- 08: Videor steg 1 – uppladdning, lista, visningar, likes, kvot (spec: docs/videos-spec.md)
alter table public.teams add column if not exists video_quota_gb int not null default 20 check (video_quota_gb between 0 and 2000);
alter table public.profiles add column if not exists video_terms_at timestamptz;

create table if not exists public.videos(
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  kind text not null default 'match' check (kind in ('match','training','other')),
  played_on date,
  opponent text check (length(opponent)<=80),
  description text not null default '' check (length(description)<=2000),
  path text not null unique,
  thumb boolean not null default false,
  size_bytes bigint not null check (size_bytes>0 and size_bytes<=2147483648),
  duration_s real not null check (duration_s>0 and duration_s<=7260),
  width int, height int,
  status text not null default 'uploading' check (status in ('uploading','ready')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now());
create index if not exists videos_team_idx on public.videos(team_id, created_at desc);
alter table public.videos enable row level security;

create table if not exists public.video_views(
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  max_pos real not null default 0);
create index if not exists video_views_vt_idx on public.video_views(video_id, team_id);
create index if not exists video_views_u_idx on public.video_views(user_id);
alter table public.video_views enable row level security;

create table if not exists public.video_likes(
  video_id uuid not null references public.videos(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(video_id,user_id));
alter table public.video_likes enable row level security;

-- Finns videon (klar) i laget? Steg 2 lägger till delade videor här.
create or replace function public.video_in_team(p_video uuid, p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.videos v where v.id=p_video and v.status='ready' and v.team_id=p_team)
$$;
create or replace function public.video_can_watch(p_video uuid, p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select public.team_role(p_team) is not null and public.video_in_team(p_video,p_team)
$$;
create or replace function public.video_can_manage(p_video uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.videos v where v.id=p_video
    and (v.created_by=auth.uid() or public.team_role(v.team_id) in ('coach','clubadmin')))
$$;

-- Lagring: privat bucket, max 2 GB per fil
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('videos','videos',false,2147483648,array['video/mp4','video/quicktime','video/webm','video/x-m4v','image/jpeg'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create or replace function public.video_obj(p_name text) returns uuid
language sql stable security definer set search_path='' as $$
  select v.id from public.videos v where v.path=p_name or v.team_id::text||'/'||v.id::text||'.jpg'=p_name limit 1
$$;
create or replace function public.video_obj_read(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.videos v
    join public.teams t on public.video_in_team(v.id,t.id)
    where v.id=public.video_obj(p_name) and public.team_role(t.id) is not null)
$$;
create or replace function public.video_obj_write(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.videos v where v.id=public.video_obj(p_name)
    and v.status='uploading' and v.created_by=auth.uid())
$$;
create or replace function public.video_obj_delete(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select public.video_can_manage(public.video_obj(p_name))
$$;
drop policy if exists "videos read" on storage.objects;
drop policy if exists "videos insert" on storage.objects;
drop policy if exists "videos delete" on storage.objects;
create policy "videos read" on storage.objects for select to authenticated using (bucket_id='videos' and public.video_obj_read(name));
create policy "videos insert" on storage.objects for insert to authenticated with check (bucket_id='videos' and public.video_obj_write(name));
create policy "videos delete" on storage.objects for delete to authenticated using (bucket_id='videos' and public.video_obj_delete(name));

-- 08b: avbrutna uppladdningar räknas bara i 24 h; klubbens videoanvändning
create or replace function public.team_video_used(p_team uuid) returns bigint
language sql stable security definer set search_path='' as $$
  select coalesce(sum(size_bytes),0)::bigint from public.videos
  where team_id=p_team and (status='ready' or created_at>now()-interval '24 hours')
$$;
revoke execute on function public.team_video_used(uuid) from public, anon;
create or replace function public.club_video_usage(p_club uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.is_club_admin(p_club) then raise exception 'not_clubadmin'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('team_id',t.id,'quota_gb',t.video_quota_gb,'used_bytes',public.team_video_used(t.id),
    'videos',(select count(*) from public.videos v where v.team_id=t.id and v.status='ready'))) from public.teams t where t.club_id=p_club),'[]');
end $$;
revoke execute on function public.club_video_usage(uuid) from public, anon;
grant execute on function public.club_video_usage(uuid) to authenticated;

-- Lista
create or replace function public.videos_list(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team); mgr boolean; u uuid := auth.uid();
begin
  if r is null then raise exception 'no_access'; end if;
  mgr := r in ('coach','clubadmin');
  return jsonb_build_object(
    'can_upload', mgr,
    'terms_ok', (select video_terms_at is not null from public.profiles where id=u),
    'quota_gb', (select video_quota_gb from public.teams where id=p_team),
    'used_bytes', public.team_video_used(p_team),
    'videos', coalesce((select jsonb_agg(jsonb_build_object(
        'id',v.id,'team_id',v.team_id,'title',v.title,'kind',v.kind,'played_on',v.played_on,'opponent',v.opponent,
        'description',v.description,'path',v.path,'thumb',v.thumb,'size_bytes',v.size_bytes,'duration_s',v.duration_s,
        'width',v.width,'height',v.height,'status',v.status,'created_at',v.created_at,
        'by',(select trim(first_name||' '||last_name) from public.profiles where id=v.created_by),
        'mine',v.created_by=u,
        'can_manage',public.video_can_manage(v.id),
        'views',(select count(*) from public.video_views w where w.video_id=v.id and w.team_id=p_team),
        'likes',(select count(*) from public.video_likes l where l.video_id=v.id and l.team_id=p_team),
        'liked',exists(select 1 from public.video_likes l where l.video_id=v.id and l.user_id=u),
        'seen',exists(select 1 from public.video_views w where w.video_id=v.id and w.user_id=u))
      order by coalesce(v.played_on,v.created_at::date) desc, v.created_at desc)
      from public.videos v where public.video_in_team(v.id,p_team) or (mgr and v.team_id=p_team and v.status='uploading')),'[]'));
end $$;

create or replace function public.video_terms_accept() returns void
language sql security definer set search_path='' as $$
  update public.profiles set video_terms_at=now() where id=auth.uid() and video_terms_at is null
$$;

-- Skapa (reserverar kvot), markera klar, ändra, ta bort
create or replace function public.video_meta_check(p jsonb) returns void
language plpgsql immutable set search_path='' as $$
begin
  if length(trim(coalesce(p->>'title','')))=0 then raise exception 'bad_name'; end if;
  if coalesce(p->>'kind','match') not in ('match','training','other') then raise exception 'bad_kind'; end if;
end $$;
create or replace function public.video_create(p_team uuid, p_meta jsonb, p_size bigint, p_duration real, p_width int, p_height int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r text := public.team_role(p_team); vid uuid := gen_random_uuid(); q bigint; used bigint;
begin
  if r is null or r not in ('coach','clubadmin') then raise exception 'not_coach'; end if;
  if (select video_terms_at from public.profiles where id=auth.uid()) is null then raise exception 'terms'; end if;
  perform public.video_meta_check(p_meta);
  if p_size is null or p_size<=0 or p_size>2147483648 then raise exception 'too_large'; end if;
  if p_duration is null or p_duration<=0 or p_duration>7260 then raise exception 'too_long'; end if;
  select video_quota_gb::bigint*1073741824 into q from public.teams where id=p_team;
  used := public.team_video_used(p_team);
  if used+p_size>q then raise exception 'over_quota'; end if;
  insert into public.videos(id,team_id,title,kind,played_on,opponent,description,path,size_bytes,duration_s,width,height,created_by)
  values(vid,p_team,trim(p_meta->>'title'),coalesce(p_meta->>'kind','match'),nullif(p_meta->>'played_on','')::date,
    nullif(trim(coalesce(p_meta->>'opponent','')),''),coalesce(p_meta->>'description',''),
    p_team::text||'/'||vid::text||'.mp4',p_size,p_duration,p_width,p_height,auth.uid());
  return jsonb_build_object('id',vid,'path',p_team::text||'/'||vid::text||'.mp4','thumb_path',p_team::text||'/'||vid::text||'.jpg');
end $$;

drop function if exists public.video_ready(uuid);
create or replace function public.video_ready(p_id uuid, p_duration real default null) returns void
language plpgsql security definer set search_path='' as $$
declare v public.videos; sz bigint; q bigint; used bigint;
begin
  select * into v from public.videos where id=p_id;
  if v.id is null or v.created_by is distinct from auth.uid() then raise exception 'no_access'; end if;
  select (metadata->>'size')::bigint into sz from storage.objects where bucket_id='videos' and name=v.path;
  if sz is null then raise exception 'not_uploaded'; end if;
  select video_quota_gb::bigint*1073741824 into q from public.teams where id=v.team_id;
  used := public.team_video_used(v.team_id)-case when v.created_at>now()-interval '24 hours' then v.size_bytes else 0 end;
  if used+sz>q then raise exception 'over_quota'; end if;
  update public.videos set status='ready', size_bytes=sz,
    duration_s=case when p_duration>0 and p_duration<=7260 then p_duration else duration_s end,
    thumb=exists(select 1 from storage.objects where bucket_id='videos' and name=v.team_id::text||'/'||v.id::text||'.jpg')
  where id=p_id;
end $$;

create or replace function public.video_update(p_id uuid, p_meta jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.video_can_manage(p_id) then raise exception 'not_coach'; end if;
  perform public.video_meta_check(p_meta);
  update public.videos set title=trim(p_meta->>'title'),kind=coalesce(p_meta->>'kind','match'),
    played_on=nullif(p_meta->>'played_on','')::date,opponent=nullif(trim(coalesce(p_meta->>'opponent','')),''),
    description=coalesce(p_meta->>'description','') where id=p_id;
end $$;

create or replace function public.video_delete(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.video_can_manage(p_id) then raise exception 'not_coach'; end if;
  delete from public.videos where id=p_id;
end $$;

-- Visningar och likes
create or replace function public.video_view_start(p_video uuid, p_team uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare i bigint;
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  insert into public.video_views(video_id,team_id,user_id) values(p_video,p_team,auth.uid()) returning id into i;
  return i;
end $$;
create or replace function public.video_view_pos(p_view bigint, p_pos real) returns void
language sql security definer set search_path='' as $$
  update public.video_views w set max_pos=greatest(w.max_pos,least(p_pos,(select duration_s from public.videos where id=w.video_id)))
  where w.id=p_view and w.user_id=auth.uid() and p_pos>=0
$$;
create or replace function public.video_like(p_video uuid, p_team uuid, p_on boolean) returns int
language plpgsql security definer set search_path='' as $$
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  if p_on then insert into public.video_likes(video_id,team_id,user_id) values(p_video,p_team,auth.uid()) on conflict do nothing;
  else delete from public.video_likes where video_id=p_video and user_id=auth.uid(); end if;
  return (select count(*) from public.video_likes where video_id=p_video and team_id=p_team);
end $$;

-- Statistik (bara tränare/klubbadmin i laget)
create or replace function public.video_stats(p_video uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d real;
begin
  if coalesce(public.team_role(p_team),'') not in ('coach','clubadmin') or not public.video_in_team(p_video,p_team) then raise exception 'not_coach'; end if;
  select duration_s into d from public.videos where id=p_video;
  return jsonb_build_object(
    'viewers', coalesce((select jsonb_agg(x order by x->>'last_at' desc) from (
      select jsonb_build_object('user_id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
        'views',count(*),'first_at',min(w.started_at),'last_at',max(w.started_at),
        'pct',least(100,round(100*max(w.max_pos)/nullif(d,0)))) x
      from public.video_views w join public.profiles p on p.id=w.user_id
      where w.video_id=p_video and w.team_id=p_team group by p.id) s),'[]'),
    'likers', coalesce((select jsonb_agg(jsonb_build_object('user_id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) order by l.created_at)
      from public.video_likes l join public.profiles p on p.id=l.user_id where l.video_id=p_video and l.team_id=p_team),'[]'),
    'members', (select count(*) from public.memberships m where m.team_id=p_team and m.status='active'));
end $$;

-- Kvot per lag (klubbadmin)
create or replace function public.team_video_quota_set(p_team uuid, p_gb int) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.is_club_admin((select club_id from public.teams where id=p_team)) then raise exception 'not_clubadmin'; end if;
  if p_gb is null or p_gb<0 or p_gb>2000 then raise exception 'bad_quota'; end if;
  update public.teams set video_quota_gb=p_gb where id=p_team;
end $$;

revoke execute on function public.video_meta_check(jsonb) from public, anon;
revoke execute on function public.video_in_team(uuid,uuid) from public, anon;
revoke execute on function public.video_obj(text) from public, anon;
revoke execute on function public.videos_list(uuid), public.video_terms_accept(), public.video_create(uuid,jsonb,bigint,real,int,int),
  public.video_ready(uuid,real), public.video_update(uuid,jsonb), public.video_delete(uuid), public.video_view_start(uuid,uuid),
  public.video_view_pos(bigint,real), public.video_like(uuid,uuid,boolean), public.video_stats(uuid,uuid),
  public.team_video_quota_set(uuid,int) from public, anon;
grant execute on function public.videos_list(uuid), public.video_terms_accept(), public.video_create(uuid,jsonb,bigint,real,int,int),
  public.video_ready(uuid,real), public.video_update(uuid,jsonb), public.video_delete(uuid), public.video_view_start(uuid,uuid),
  public.video_view_pos(bigint,real), public.video_like(uuid,uuid,boolean), public.video_stats(uuid,uuid),
  public.team_video_quota_set(uuid,int) to authenticated;
