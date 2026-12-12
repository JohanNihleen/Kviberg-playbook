-- Anhöriga och Publikt (Johan 2026-12-12, docs/chatt-anhoriga-spec.md)
-- Anhöriga är en egen roll i memberships. team_role() returnerar null för dem, så alla befintliga funktioner
-- nekar dem automatiskt. De släpps bara in uttryckligen: publika videor/bilder (videos.public) och chatten.

alter table public.memberships drop constraint if exists memberships_role_check;
alter table public.memberships add constraint memberships_role_check check (role in ('player','coach','relative'));
alter table public.teams add column if not exists relative_token text unique default encode(extensions.gen_random_bytes(12),'hex');
update public.teams set relative_token=encode(extensions.gen_random_bytes(12),'hex') where relative_token is null;
alter table public.videos add column if not exists public boolean not null default false;

create table if not exists public.relative_links(
  team_id uuid not null references public.teams(id) on delete cascade,
  relative_id uuid not null references public.profiles(id) on delete cascade,
  player_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(team_id,relative_id,player_id));
alter table public.relative_links enable row level security;

-- 'coach' > 'clubadmin' > 'player' > null. Anhöriga får null (rollen kollas nu uttryckligen).
create or replace function public.team_role(p_team uuid) returns text
language sql stable security definer set search_path='' as $$
  select case
    when auth.uid() is null then null
    when exists(select 1 from public.memberships m where m.team_id=p_team and m.user_id=auth.uid() and m.status='active' and m.role='coach') then 'coach'
    when exists(select 1 from public.teams t join public.club_admins a on a.club_id=t.club_id where t.id=p_team and a.user_id=auth.uid())
      or (public.is_platform_admin() and exists(select 1 from public.teams where id=p_team)) then 'clubadmin'
    when exists(select 1 from public.memberships m where m.team_id=p_team and m.user_id=auth.uid() and m.status='active' and m.role='player') then 'player'
  end
$$;

-- godkänd anhörig i laget (och inget mer)
create or replace function public.team_rel(p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and public.team_role(p_team) is null
    and exists(select 1 from public.memberships m where m.team_id=p_team and m.user_id=auth.uid() and m.status='active' and m.role='relative')
$$;

-- anhörig får se en video/bild: publik och i laget
create or replace function public.video_rel_watch(p_video uuid, p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select public.team_rel(p_team) and public.video_in_team(p_video,p_team)
    and exists(select 1 from public.videos where id=p_video and public)
$$;

create or replace function public.video_obj_read(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.videos v
    join public.teams t on public.video_in_team(v.id,t.id)
    where v.id=public.video_obj(p_name) and (public.team_role(t.id) is not null or (v.public and public.team_rel(t.id))))
  or public.video_can_manage(public.video_obj(p_name))
$$;

create or replace function public.video_like(p_video uuid, p_team uuid, p_on boolean) returns integer
language plpgsql security definer set search_path='' as $$
begin
  if not (public.video_can_watch(p_video,p_team) or public.video_rel_watch(p_video,p_team)) then raise exception 'no_access'; end if;
  if p_on then insert into public.video_likes(video_id,team_id,user_id) values(p_video,p_team,auth.uid()) on conflict do nothing;
  else delete from public.video_likes where video_id=p_video and user_id=auth.uid(); end if;
  return (select count(*) from public.video_likes where video_id=p_video and team_id=p_team);
end $$;

create or replace function public.video_view_start(p_video uuid, p_team uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare i bigint;
begin
  if not (public.video_can_watch(p_video,p_team) or public.video_rel_watch(p_video,p_team)) then raise exception 'no_access'; end if;
  insert into public.video_views(video_id,team_id,user_id) values(p_video,p_team,auth.uid()) returning id into i;
  return i;
end $$;

-- Publikt sätts bara av tränare/klubbadmin i videons eget lag
create or replace function public.video_public_set(p_video uuid, p_on boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  if coalesce(public.team_role((select team_id from public.videos where id=p_video)),'') not in ('coach','clubadmin') then raise exception 'no_access'; end if;
  update public.videos set public=coalesce(p_on,false) where id=p_video;
  return coalesce(p_on,false);
end $$;

-- spelare i ungdomslag (U13) laddar aldrig upp; Publikt vid uppladdning bara för tränare/klubbadmin
create or replace function public.video_create(p_team uuid, p_meta jsonb, p_size bigint, p_duration real, p_width integer, p_height integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r text := public.team_role(p_team); vid uuid := gen_random_uuid(); q bigint; used bigint;
  img boolean := coalesce(p_meta->>'media','video')='image'; pth text;
begin
  if r is null then raise exception 'no_access'; end if;
  if r='player' and (select youth from public.teams where id=p_team) then raise exception 'youth_upload'; end if;
  if (select video_terms_at from public.profiles where id=auth.uid()) is null then raise exception 'terms'; end if;
  perform public.video_meta_check(p_meta);
  if coalesce(p_meta->>'media','video') not in ('video','image') then raise exception 'bad_kind'; end if;
  if p_size is null or p_size<=0 or p_size>(case when img then 15728640 else 2147483648 end) then raise exception 'too_large'; end if;
  if not img and (p_duration is null or p_duration<=0 or p_duration>7260) then raise exception 'too_long'; end if;
  if r='player' and (select count(*) from public.videos where created_by=auth.uid() and created_at>now()-interval '1 hour')>=(case when img then 40 else 20 end) then raise exception 'rate_limited'; end if;
  select video_quota_gb::bigint*1073741824 into q from public.teams where id=p_team;
  used := public.team_video_used(p_team);
  if used+p_size>q then raise exception 'over_quota'; end if;
  pth := p_team::text||'/'||vid::text||case when img then '.jpg' else '.mp4' end;
  insert into public.videos(id,team_id,title,kind,played_on,opponent,description,path,size_bytes,duration_s,width,height,created_by,media,public)
  values(vid,p_team,trim(p_meta->>'title'),coalesce(p_meta->>'kind','match'),nullif(p_meta->>'played_on','')::date,
    nullif(trim(coalesce(p_meta->>'opponent','')),''),coalesce(p_meta->>'description',''),
    pth,p_size,case when img then 0 else p_duration end,p_width,p_height,auth.uid(),case when img then 'image' else 'video' end,
    r in ('coach','clubadmin') and coalesce((p_meta->>'public')::boolean,false));
  perform public.video_people_save(vid,p_meta->'people');
  return jsonb_build_object('id',vid,'path',pth,'thumb_path',p_team::text||'/'||vid::text||'.jpg','media',case when img then 'image' else 'video' end);
end $$;

create or replace function public.video_add_youtube(p_team uuid, p_meta jsonb, p_yt text, p_duration real) returns uuid
language plpgsql security definer set search_path='' as $$
declare r text := public.team_role(p_team); vid uuid := gen_random_uuid();
begin
  if r is null then raise exception 'no_access'; end if;
  if r='player' and (select youth from public.teams where id=p_team) then raise exception 'youth_upload'; end if;
  perform public.video_meta_check(p_meta);
  if p_yt is null or p_yt !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'bad_youtube'; end if;
  if p_duration is null or p_duration<=0 then p_duration := 1; end if;
  if p_duration>43200 then raise exception 'too_long'; end if;
  if r='player' and (select count(*) from public.videos where created_by=auth.uid() and created_at>now()-interval '1 hour')>=20 then raise exception 'rate_limited'; end if;
  insert into public.videos(id,team_id,title,kind,played_on,opponent,description,path,size_bytes,duration_s,youtube_id,status,created_by,public)
  values(vid,p_team,trim(p_meta->>'title'),coalesce(p_meta->>'kind','match'),nullif(p_meta->>'played_on','')::date,
    nullif(trim(coalesce(p_meta->>'opponent','')),''),coalesce(p_meta->>'description',''),
    'yt:'||vid::text,0,p_duration,p_yt,'ready',auth.uid(),
    r in ('coach','clubadmin') and coalesce((p_meta->>'public')::boolean,false));
  perform public.video_people_save(vid,p_meta->'people');
  return vid;
end $$;

-- videolistan: anhöriga får bara publika, med färre fält (inga kommentarer, visningar eller kopplingar)
create or replace function public.videos_list(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team); mgr boolean; u uuid := auth.uid();
begin
  if r is null then
    if not public.team_rel(p_team) then raise exception 'no_access'; end if;
    return jsonb_build_object('can_upload',false,'can_notify',false,'relative',true,'terms_ok',true,'quota_gb',0,'used_bytes',0,
      'videos', coalesce((select jsonb_agg(jsonb_build_object(
          'id',v.id,'team_id',v.team_id,'title',v.title,'kind',v.kind,'played_on',v.played_on,'opponent',v.opponent,
          'description',v.description,'path',v.path,'thumb',v.thumb,'media',v.media,'yt',v.youtube_id,'size_bytes',0,'duration_s',v.duration_s,
          'width',v.width,'height',v.height,'status',v.status,'created_at',v.created_at,'public',true,
          'by',(select trim(first_name||' '||last_name) from public.profiles where id=v.created_by),
          'by_p',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=v.created_by),
          'mine',false,'people',public.video_people_json(v.id),'can_manage',false,'can_share',false,'can_public',false,'notified',true,
          'views',0,'comments',0,'links','[]'::jsonb,
          'likes',(select count(*) from public.video_likes l where l.video_id=v.id and l.team_id=p_team),
          'liked',exists(select 1 from public.video_likes l where l.video_id=v.id and l.user_id=u),
          'seen_at',(select max(w.started_at) from public.video_views w where w.video_id=v.id and w.user_id=u),
          'seen',not public.video_fresh(v.id,p_team) or exists(select 1 from public.video_views w where w.video_id=v.id and w.user_id=u))
        order by coalesce(v.played_on,v.created_at::date) desc, v.created_at desc)
        from public.videos v where v.public and public.video_in_team(v.id,p_team)),'[]'));
  end if;
  mgr := r in ('coach','clubadmin');
  return jsonb_build_object(
    'can_upload', not (r='player' and coalesce((select youth from public.teams where id=p_team),false)),
    'can_notify', mgr,
    'terms_ok', (select video_terms_at is not null from public.profiles where id=u),
    'quota_gb', (select video_quota_gb from public.teams where id=p_team),
    'used_bytes', public.team_video_used(p_team),
    'videos', coalesce((select jsonb_agg(jsonb_build_object(
        'id',v.id,'team_id',v.team_id,'title',v.title,'kind',v.kind,'played_on',v.played_on,'opponent',v.opponent,
        'description',v.description,'path',v.path,'thumb',v.thumb,'media',v.media,'yt',v.youtube_id,'size_bytes',v.size_bytes,'duration_s',v.duration_s,
        'width',v.width,'height',v.height,'status',v.status,'created_at',v.created_at,'public',v.public,
        'src_team_name',case when v.team_id<>p_team then (select name from public.teams where id=v.team_id) end,
        'by',(select trim(first_name||' '||last_name) from public.profiles where id=v.created_by),
        'by_p',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=v.created_by),
        'mine',v.created_by=u,
        'people',public.video_people_json(v.id),
        'can_manage',v.team_id=p_team and public.video_can_manage(v.id),
        'can_share',v.team_id=p_team and v.status='ready' and (public.is_club_admin((select club_id from public.teams where id=v.team_id)) or public.is_team_coach(v.team_id)),
        'can_public',coalesce(public.team_role(v.team_id),'') in ('coach','clubadmin'),
        'notified',v.notified_at is not null,
        'views',(select count(*) from public.video_views w where w.video_id=v.id and w.team_id=p_team),
        'likes',(select count(*) from public.video_likes l where l.video_id=v.id and l.team_id=p_team),
        'comments',(select count(*) from public.video_comments c where c.video_id=v.id and c.team_id=p_team),
        'links',public.video_links_json(v.id,p_team),
        'liked',exists(select 1 from public.video_likes l where l.video_id=v.id and l.user_id=u),
        'seen_at',(select max(w.started_at) from public.video_views w where w.video_id=v.id and w.user_id=u),
        'seen',not public.video_fresh(v.id,p_team) or exists(select 1 from public.video_views w where w.video_id=v.id and w.user_id=u))
      order by coalesce(v.played_on,v.created_at::date) desc, v.created_at desc)
      from public.videos v where public.video_in_team(v.id,p_team)
        or (v.team_id=p_team and v.status='uploading' and (mgr or v.created_by=u))),'[]'));
end $$;

-- ---------- inbjudan för anhöriga ----------
create or replace function public.join_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare t public.teams; c public.clubs; k text;
begin
  select * into t from public.teams where player_token=p_token;
  if found then k:='player';
  else
    select * into t from public.teams where relative_token=p_token;
    if found then k:='relative';
    else select * into t from public.teams where coach_token=p_token; if found then k:='coach'; end if;
    end if;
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
  else
    select * into t from public.teams where relative_token=p_token;
    if found then k:='relative';
    else select * into t from public.teams where coach_token=p_token and coach_token_expires>now(); if found then k:='coach'; end if;
    end if;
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
    insert into public.memberships(team_id,user_id,role,status) values (t.id,auth.uid(),k,'pending');
  end if;
  select * into m from public.memberships where team_id=t.id and user_id=auth.uid();
  return public.team_json(t.id) || jsonb_build_object('kind',k,'role',m.role,'status',m.status,
    'need_kids', m.role='relative' and not exists(select 1 from public.relative_links l where l.team_id=t.id and l.relative_id=auth.uid()));
end $$;

create or replace function public.team_link_relative(p_team uuid) returns text
language plpgsql security definer set search_path='' as $$
declare k text := encode(extensions.gen_random_bytes(12),'hex');
begin
  if coalesce(public.team_role(p_team),'') not in ('coach','clubadmin') then raise exception 'no_access'; end if;
  update public.teams set relative_token=k where id=p_team;
  return k;
end $$;

-- spelarna en anhörig kan välja bland (förnamn + första bokstaven i efternamnet)
create or replace function public.rel_players(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare mgr boolean := coalesce(public.team_role(p_team),'') in ('coach','clubadmin');
begin
  if not (mgr or exists(select 1 from public.memberships where team_id=p_team and user_id=auth.uid() and role='relative')) then raise exception 'no_access'; end if;
  return jsonb_build_object('team',public.team_json(p_team),
    'players',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'first_name',p.first_name,
        'last_name',case when mgr then p.last_name else left(coalesce(p.last_name,''),1) end,'number',m.number) order by p.first_name,p.last_name)
      from public.memberships m join public.profiles p on p.id=m.user_id
      where m.team_id=p_team and m.role='player' and m.status='active'),'[]'),
    'mine',coalesce((select jsonb_agg(l.player_id) from public.relative_links l where l.team_id=p_team and l.relative_id=auth.uid()),'[]'));
end $$;

-- vilka spelare en anhörig hör till: den anhöriga själv medan hen väntar, tränare/klubbadmin alltid
create or replace function public.rel_links_set(p_team uuid, p_user uuid, p_players uuid[]) returns void
language plpgsql security definer set search_path='' as $$
declare mgr boolean := coalesce(public.team_role(p_team),'') in ('coach','clubadmin'); m public.memberships;
begin
  select * into m from public.memberships where team_id=p_team and user_id=p_user and role='relative';
  if not found then raise exception 'no_member'; end if;
  if not (mgr or (p_user=auth.uid() and m.status='pending')) then raise exception 'no_access'; end if;
  if coalesce(array_length(p_players,1),0)=0 or array_length(p_players,1)>8 then raise exception 'bad_players'; end if;
  delete from public.relative_links where team_id=p_team and relative_id=p_user;
  insert into public.relative_links(team_id,relative_id,player_id)
  select p_team,p_user,x.user_id from public.memberships x where x.team_id=p_team and x.role='player' and x.status='active' and x.user_id=any(p_players)
  on conflict do nothing;
  if not found then raise exception 'bad_players'; end if;
end $$;

-- när någon lämnar laget: kopplingar bort; anhöriga utan kvarvarande spelare stängs av
create or replace function public.memberships_gone() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from public.relative_links where team_id=old.team_id and (relative_id=old.user_id or player_id=old.user_id);
  if old.role='player' then
    delete from public.memberships m where m.team_id=old.team_id and m.role='relative' and m.status='active'
      and not exists(select 1 from public.relative_links l where l.team_id=m.team_id and l.relative_id=m.user_id);
  end if;
  return old;
end $$;
drop trigger if exists memberships_gone on public.memberships;
create trigger memberships_gone after delete on public.memberships for each row execute function public.memberships_gone();

-- rollbyte till/från anhörig är inte tillåtet
create or replace function public.member_set(p_team uuid, p_user uuid, p_status text default null, p_role text default null, p_number integer default null, p_position text default null, p_set_numpos boolean default false)
returns void language plpgsql security definer set search_path='' as $$
declare r text := public.team_role(p_team); m public.memberships;
begin
  if r is null or r not in ('coach','clubadmin') then raise exception 'no_access'; end if;
  select * into m from public.memberships where team_id=p_team and user_id=p_user;
  if not found then raise exception 'no_member'; end if;
  if m.role='coach' and r<>'clubadmin' and p_user<>auth.uid() then raise exception 'not_clubadmin'; end if;
  if p_role is not null and p_role<>m.role and (p_role='relative' or m.role='relative') then raise exception 'bad_role'; end if;
  if p_role is not null and p_role<>m.role and r<>'clubadmin' then raise exception 'not_clubadmin'; end if;
  update public.memberships set
    status=coalesce(p_status,status), role=coalesce(p_role,role),
    number=case when p_set_numpos then p_number else number end,
    position=case when p_set_numpos then nullif(p_position,'') else position end
  where team_id=p_team and user_id=p_user;
end $$;

-- ---------- anhöriga hålls utanför lagets interna listor ----------
do $$
declare f record; d text; n text;
begin
  for f in select * from (values
    ('team_people',      $a$m.status='active' and length($a$,      $a$m.status='active' and m.role<>'relative' and length($a$),
    ('mention_save',     $a$m.user_id=x.u and m.status='active'$a$, $a$m.user_id=x.u and m.status='active' and m.role<>'relative'$a$),
    ('video_people_add', $a$m.status='active' and m.user_id=x.u$a$, $a$m.status='active' and m.role<>'relative' and m.user_id=x.u$a$),
    ('video_people_save',$a$m.status='active' and m.user_id::text=j.s$a$, $a$m.status='active' and m.role<>'relative' and m.user_id::text=j.s$a$),
    ('video_notify_data',$a$m.status='active' and m.user_id<>p_sender$a$, $a$m.status='active' and m.role<>'relative' and m.user_id<>p_sender$a$),
    ('video_stats',      $a$m.team_id=p_team and m.status='active'))$a$, $a$m.team_id=p_team and m.status='active' and m.role<>'relative'))$a$)
  ) as x(fn,a,b) loop
    select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and p.proname=f.fn;
    if position(f.b in d)>0 then continue; end if;
    if position(f.a in d)=0 then raise exception 'pattern missing in %', f.fn; end if;
    n := replace(d,f.a,f.b);
    execute n;
  end loop;
end $$;
