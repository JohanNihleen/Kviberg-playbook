-- 09: Videor steg 2 – kommentarer, kopplade kombinationer, delning i klubben, osedda, mejl (spec: docs/videos-spec.md)

alter table public.videos add column if not exists notified_at timestamptz;

-- Delning: samma modell som tactic_shares. Videon delas (kopieras inte) och räknas mot ursprungslagets kvot.
create table if not exists public.video_shares(
  video_id uuid not null references public.videos(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  created_by uuid, created_at timestamptz not null default now(),
  primary key(video_id, team_id));
create index if not exists video_shares_team_idx on public.video_shares(team_id);
alter table public.video_shares enable row level security;

-- Kommentarer: per lag, med tidpunkt i videon
create table if not exists public.video_comments(
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  at_s real not null default 0 check (at_s>=0),
  body text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  edited_at timestamptz);
create index if not exists video_comments_vt_idx on public.video_comments(video_id, team_id);
alter table public.video_comments enable row level security;

-- Kopplade kombinationer (kombinationen ska finnas i videons lag: egen eller publicerad dit)
create table if not exists public.video_tactics(
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos(id) on delete cascade,
  tactic_team uuid not null, tactic_id text not null,
  at_s real check (at_s is null or at_s>=0),
  created_by uuid, created_at timestamptz not null default now(),
  foreign key (tactic_team, tactic_id) references public.tactics(team_id, id) on delete cascade on update cascade);
create index if not exists video_tactics_v_idx on public.video_tactics(video_id);
create index if not exists video_tactics_t_idx on public.video_tactics(tactic_team, tactic_id);
alter table public.video_tactics enable row level security;

-- Videon finns i laget: eget lag eller delad dit
create or replace function public.video_in_team(p_video uuid, p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.videos v where v.id=p_video and v.status='ready'
    and (v.team_id=p_team or exists(select 1 from public.video_shares s where s.video_id=v.id and s.team_id=p_team)))
$$;

-- Kombinationens id sett från ett lag (samma id-schema som team_tactics), null om den inte finns där
create or replace function public.video_tid(p_team uuid, p_tteam uuid, p_tid text) returns text
language sql stable security definer set search_path='' as $$
  select case when p_tteam=p_team then p_tid
    when exists(select 1 from public.tactic_shares s where s.src_team=p_tteam and s.tactic_id=p_tid and s.team_id=p_team)
      then 's'||left(replace(p_tteam::text,'-',''),8)||'-'||p_tid end
$$;
create or replace function public.video_links_json(p_video uuid, p_team uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'tid',public.video_tid(p_team,l.tactic_team,l.tactic_id),
      'name',x.data->>'name','type',coalesce(x.data->>'type','off'),'at',l.at_s) order by l.at_s nulls first, l.id),'[]')
  from public.video_tactics l join public.tactics x on x.team_id=l.tactic_team and x.id=l.tactic_id
  where l.video_id=p_video and public.video_tid(p_team,l.tactic_team,l.tactic_id) is not null
$$;

-- Antal osedda videor i laget (för badgen på fliken Videor)
create or replace function public.videos_unseen(p_team uuid) returns int
language sql stable security definer set search_path='' as $$
  select count(*)::int from public.videos v
  where public.video_in_team(v.id,p_team)
    and not exists(select 1 from public.video_views w where w.video_id=v.id and w.user_id=auth.uid())
$$;

create or replace function public.team_playbook(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team);
begin
  if r is null then raise exception 'no_access'; end if;
  return jsonb_build_object('role',r,'team',public.team_json(p_team),
    'glossary', case when r in ('coach','clubadmin') then (select c.glossary from public.clubs c join public.teams t on t.club_id=c.id where t.id=p_team) else '' end,
    'pending', case when r in ('coach','clubadmin') then (select count(*) from public.memberships where team_id=p_team and status='pending') else 0 end,
    'vnew', public.videos_unseen(p_team),
    'tactics', public.team_tactics(p_team));
end $$;

-- Lista (nu med delade videor, kommentarsantal och kopplade kombinationer)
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
        'src_team_name',case when v.team_id<>p_team then (select name from public.teams where id=v.team_id) end,
        'by',(select trim(first_name||' '||last_name) from public.profiles where id=v.created_by),
        'mine',v.created_by=u,
        'can_manage',v.team_id=p_team and public.video_can_manage(v.id),
        'can_share',v.team_id=p_team and v.status='ready' and (public.is_club_admin((select club_id from public.teams where id=v.team_id)) or public.is_team_coach(v.team_id)),
        'notified',v.notified_at is not null,
        'views',(select count(*) from public.video_views w where w.video_id=v.id and w.team_id=p_team),
        'likes',(select count(*) from public.video_likes l where l.video_id=v.id and l.team_id=p_team),
        'comments',(select count(*) from public.video_comments c where c.video_id=v.id and c.team_id=p_team),
        'links',public.video_links_json(v.id,p_team),
        'liked',exists(select 1 from public.video_likes l where l.video_id=v.id and l.user_id=u),
        'seen',exists(select 1 from public.video_views w where w.video_id=v.id and w.user_id=u))
      order by coalesce(v.played_on,v.created_at::date) desc, v.created_at desc)
      from public.videos v where public.video_in_team(v.id,p_team) or (mgr and v.team_id=p_team and v.status='uploading')),'[]'));
end $$;

-- Vilket av mina lag kan jag se videon i? (för mejllänkar när man står i ett annat lag)
create or replace function public.video_home(p_video uuid) returns uuid
language sql stable security definer set search_path='' as $$
  select t.id from public.teams t where public.video_can_watch(p_video,t.id)
  order by (t.id=(select team_id from public.videos where id=p_video)) desc limit 1
$$;

-- Kommentarer
create or replace function public.video_comments(p_video uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare mgr boolean := coalesce(public.team_role(p_team),'') in ('coach','clubadmin');
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'at',c.at_s,'body',c.body,'created_at',c.created_at,'edited',c.edited_at is not null,
      'user_id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
      'mine',c.user_id=auth.uid(),'can_delete',c.user_id=auth.uid() or mgr) order by c.at_s, c.created_at)
    from public.video_comments c join public.profiles p on p.id=c.user_id where c.video_id=p_video and c.team_id=p_team),'[]');
end $$;
create or replace function public.video_comment_add(p_video uuid, p_team uuid, p_at real, p_body text) returns bigint
language plpgsql security definer set search_path='' as $$
declare i bigint; d real;
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  if length(trim(coalesce(p_body,'')))=0 then raise exception 'bad_body'; end if;
  if length(trim(p_body))>1000 then raise exception 'too_large'; end if;
  if (select count(*) from public.video_comments where user_id=auth.uid() and created_at>now()-interval '1 minute')>=20 then raise exception 'rate_limited'; end if;
  select duration_s into d from public.videos where id=p_video;
  insert into public.video_comments(video_id,team_id,user_id,at_s,body)
  values(p_video,p_team,auth.uid(),greatest(0,least(coalesce(p_at,0),d)),trim(p_body)) returning id into i;
  return i;
end $$;
create or replace function public.video_comment_edit(p_id bigint, p_body text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if length(trim(coalesce(p_body,'')))=0 then raise exception 'bad_body'; end if;
  if length(trim(p_body))>1000 then raise exception 'too_large'; end if;
  update public.video_comments set body=trim(p_body), edited_at=now()
  where id=p_id and user_id=auth.uid() and public.video_can_watch(video_id,team_id);
  if not found then raise exception 'no_access'; end if;
end $$;
create or replace function public.video_comment_delete(p_id bigint) returns void
language plpgsql security definer set search_path='' as $$
begin
  delete from public.video_comments c where c.id=p_id
    and (c.user_id=auth.uid() or coalesce(public.team_role(c.team_id),'') in ('coach','clubadmin'));
  if not found then raise exception 'no_access'; end if;
end $$;

-- Kopplade kombinationer (de som får hantera videon)
create or replace function public.video_links(p_video uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  return public.video_links_json(p_video,p_team);
end $$;
create or replace function public.video_link_add(p_video uuid, p_tteam uuid, p_tid text, p_at real) returns bigint
language plpgsql security definer set search_path='' as $$
declare v public.videos; i bigint;
begin
  select * into v from public.videos where id=p_video and status='ready';
  if v.id is null or not public.video_can_manage(p_video) then raise exception 'not_coach'; end if;
  if public.video_tid(v.team_id,p_tteam,p_tid) is null or not exists(select 1 from public.tactics where team_id=p_tteam and id=p_tid) then raise exception 'no_tactic'; end if;
  if (select count(*) from public.video_tactics where video_id=p_video)>=200 then raise exception 'too_large'; end if;
  insert into public.video_tactics(video_id,tactic_team,tactic_id,at_s,created_by)
  values(p_video,p_tteam,p_tid,case when p_at is null then null else greatest(0,least(p_at,v.duration_s)) end,auth.uid()) returning id into i;
  return i;
end $$;
create or replace function public.video_link_delete(p_id bigint) returns void
language plpgsql security definer set search_path='' as $$
begin
  delete from public.video_tactics l where l.id=p_id and public.video_can_manage(l.video_id);
  if not found then raise exception 'not_coach'; end if;
end $$;

-- Videor där en kombination är kopplad, sett från ett lag
create or replace function public.tactic_videos(p_team uuid, p_tteam uuid, p_tid text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if public.team_role(p_team) is null then raise exception 'no_access'; end if;
  if public.video_tid(p_team,p_tteam,p_tid) is null then return '[]'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'team_id',v.team_id,'title',v.title,'kind',v.kind,'played_on',v.played_on,
      'opponent',v.opponent,'duration_s',v.duration_s,'thumb',v.thumb,
      'at',(select jsonb_agg(l.at_s order by l.at_s) from public.video_tactics l where l.video_id=v.id and l.tactic_team=p_tteam and l.tactic_id=p_tid and l.at_s is not null))
      order by coalesce(v.played_on,v.created_at::date) desc)
    from public.videos v where public.video_in_team(v.id,p_team)
      and exists(select 1 from public.video_tactics l where l.video_id=v.id and l.tactic_team=p_tteam and l.tactic_id=p_tid)),'[]');
end $$;

-- Delning i klubben
create or replace function public.video_share_info(p_video uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v public.videos; c uuid; adm boolean; src_coach boolean;
begin
  select * into v from public.videos where id=p_video and status='ready';
  if v.id is null then raise exception 'no_access'; end if;
  c := (select club_id from public.teams where id=v.team_id); adm := public.is_club_admin(c); src_coach := public.is_team_coach(v.team_id);
  if not (adm or src_coach) then raise exception 'not_coach'; end if;
  return jsonb_build_object('is_admin',adm,'teams',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,
      'on',exists(select 1 from public.video_shares s where s.video_id=v.id and s.team_id=t.id),
      'ok',adm or public.is_team_coach(t.id)) order by t.name)
    from public.teams t where t.club_id=c and t.id<>v.team_id),'[]'));
end $$;
create or replace function public.video_publish(p_video uuid, p_team uuid, p_on boolean) returns void
language plpgsql security definer set search_path='' as $$
declare v public.videos; c1 uuid; c2 uuid := (select club_id from public.teams where id=p_team); adm boolean;
begin
  select * into v from public.videos where id=p_video and status='ready';
  if v.id is null then raise exception 'no_access'; end if;
  c1 := (select club_id from public.teams where id=v.team_id);
  if c1 is distinct from c2 or v.team_id=p_team then raise exception 'bad_team'; end if;
  adm := public.is_club_admin(c1);
  if p_on then
    if not (adm or (public.is_team_coach(v.team_id) and public.is_team_coach(p_team))) then raise exception 'not_coach'; end if;
    insert into public.video_shares(video_id,team_id,created_by) values(p_video,p_team,auth.uid()) on conflict do nothing;
  else
    if not (adm or public.is_team_coach(v.team_id) or public.is_team_coach(p_team)) then raise exception 'not_coach'; end if;
    delete from public.video_shares where video_id=p_video and team_id=p_team;
    delete from public.video_comments where video_id=p_video and team_id=p_team;
  end if;
end $$;

-- Mejl till laget (valfritt, en gång per video). Edge Function video-notify anropar begin med användarens JWT
-- och hämtar sedan mottagarna med service role via video_notify_data.
create or replace function public.video_notify_begin(p_video uuid) returns void
language plpgsql security definer set search_path='' as $$
declare v public.videos;
begin
  select * into v from public.videos where id=p_video and status='ready';
  if v.id is null or not public.video_can_manage(p_video) or coalesce(public.team_role(v.team_id),'') not in ('coach','clubadmin') then raise exception 'not_coach'; end if;
  update public.videos set notified_at=now() where id=p_video and notified_at is null;
  if not found then raise exception 'already_sent'; end if;
end $$;
create or replace function public.video_notify_data(p_video uuid, p_sender uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('title',v.title,'kind',v.kind,'played_on',v.played_on,'opponent',v.opponent,'duration_s',v.duration_s,
    'team',t.name,'club',c.name,
    'sender',(select trim(first_name||' '||last_name) from public.profiles where id=p_sender),
    'emails',coalesce((select jsonb_agg(distinct u.email) from public.memberships m join auth.users u on u.id=m.user_id
      where m.team_id=v.team_id and m.status='active' and m.user_id<>p_sender and u.email is not null and u.email_confirmed_at is not null),'[]'))
  from public.videos v join public.teams t on t.id=v.team_id join public.clubs c on c.id=t.club_id where v.id=p_video
$$;
create or replace function public.video_notify_reset(p_video uuid) returns void
language sql security definer set search_path='' as $$
  update public.videos set notified_at=null where id=p_video
$$;

revoke execute on function public.video_tid(uuid,uuid,text), public.video_links_json(uuid,uuid), public.videos_unseen(uuid) from public, anon, authenticated;
revoke execute on function public.video_notify_data(uuid,uuid), public.video_notify_reset(uuid) from public, anon, authenticated;
grant execute on function public.video_notify_data(uuid,uuid), public.video_notify_reset(uuid) to service_role;
revoke execute on function public.video_home(uuid), public.video_comments(uuid,uuid), public.video_comment_add(uuid,uuid,real,text),
  public.video_comment_edit(bigint,text), public.video_comment_delete(bigint), public.video_links(uuid,uuid),
  public.video_link_add(uuid,uuid,text,real), public.video_link_delete(bigint), public.tactic_videos(uuid,uuid,text),
  public.video_share_info(uuid), public.video_publish(uuid,uuid,boolean), public.video_notify_begin(uuid) from public, anon;
grant execute on function public.video_home(uuid), public.video_comments(uuid,uuid), public.video_comment_add(uuid,uuid,real,text),
  public.video_comment_edit(bigint,text), public.video_comment_delete(bigint), public.video_links(uuid,uuid),
  public.video_link_add(uuid,uuid,text,real), public.video_link_delete(bigint), public.tactic_videos(uuid,uuid,text),
  public.video_share_info(uuid), public.video_publish(uuid,uuid,boolean), public.video_notify_begin(uuid) to authenticated;
