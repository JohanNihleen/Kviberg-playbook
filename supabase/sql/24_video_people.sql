-- #-taggning: vilka spelare som är med i en video. Sätts från beskrivningen (#Förnamn Efternamn) via p_meta.people.
create table if not exists public.video_people(
  video_id uuid not null references public.videos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  by_user uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  mailed_at timestamptz,
  primary key (video_id, user_id)
);
create index if not exists video_people_user on public.video_people(user_id, created_at desc);
alter table public.video_people enable row level security;

-- intern: ersätt listan (bara aktiva medlemmar i videons lag, max 30)
create or replace function public.video_people_save(p_video uuid, p_users jsonb)
returns void language plpgsql security definer set search_path to '' as $$
declare t uuid := (select team_id from public.videos where id=p_video); ids uuid[];
begin
  if p_users is null or jsonb_typeof(p_users)<>'array' then return; end if;
  select coalesce(array_agg(distinct m.user_id),'{}') into ids
  from (select (x #>> '{}') s from jsonb_array_elements(p_users) x limit 30) j
  join public.memberships m on m.team_id=t and m.status='active' and m.user_id::text=j.s;
  delete from public.video_people where video_id=p_video and not (user_id=any(ids));
  insert into public.video_people(video_id,user_id,by_user,seen_at,mailed_at)
  select p_video,u,auth.uid(),case when u=auth.uid() then now() end,case when u=auth.uid() then now() end from unnest(ids) u
  on conflict do nothing;
end $$;
revoke execute on function public.video_people_save(uuid,jsonb) from public, anon, authenticated;

create or replace function public.video_people_json(p_video uuid)
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) order by p.first_name),'[]')
  from public.video_people x join public.profiles p on p.id=x.user_id where x.video_id=p_video
$$;
revoke execute on function public.video_people_json(uuid) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.video_create(p_team uuid, p_meta jsonb, p_size bigint, p_duration real, p_width integer, p_height integer)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare r text := public.team_role(p_team); vid uuid := gen_random_uuid(); q bigint; used bigint;
begin
  if r is null then raise exception 'no_access'; end if;
  if (select video_terms_at from public.profiles where id=auth.uid()) is null then raise exception 'terms'; end if;
  perform public.video_meta_check(p_meta);
  if p_size is null or p_size<=0 or p_size>2147483648 then raise exception 'too_large'; end if;
  if p_duration is null or p_duration<=0 or p_duration>7260 then raise exception 'too_long'; end if;
  if r='player' and (select count(*) from public.videos where created_by=auth.uid() and created_at>now()-interval '1 hour')>=20 then raise exception 'rate_limited'; end if;
  select video_quota_gb::bigint*1073741824 into q from public.teams where id=p_team;
  used := public.team_video_used(p_team);
  if used+p_size>q then raise exception 'over_quota'; end if;
  insert into public.videos(id,team_id,title,kind,played_on,opponent,description,path,size_bytes,duration_s,width,height,created_by)
  values(vid,p_team,trim(p_meta->>'title'),coalesce(p_meta->>'kind','match'),nullif(p_meta->>'played_on','')::date,
    nullif(trim(coalesce(p_meta->>'opponent','')),''),coalesce(p_meta->>'description',''),
    p_team::text||'/'||vid::text||'.mp4',p_size,p_duration,p_width,p_height,auth.uid());
  perform public.video_people_save(vid,p_meta->'people');
  return jsonb_build_object('id',vid,'path',p_team::text||'/'||vid::text||'.mp4','thumb_path',p_team::text||'/'||vid::text||'.jpg');
end $function$;

CREATE OR REPLACE FUNCTION public.video_add_youtube(p_team uuid, p_meta jsonb, p_yt text, p_duration real)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare r text := public.team_role(p_team); vid uuid := gen_random_uuid();
begin
  if r is null then raise exception 'no_access'; end if;
  perform public.video_meta_check(p_meta);
  if p_yt is null or p_yt !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'bad_youtube'; end if;
  if p_duration is null or p_duration<=0 then p_duration := 1; end if;
  if p_duration>43200 then raise exception 'too_long'; end if;
  if r='player' and (select count(*) from public.videos where created_by=auth.uid() and created_at>now()-interval '1 hour')>=20 then raise exception 'rate_limited'; end if;
  insert into public.videos(id,team_id,title,kind,played_on,opponent,description,path,size_bytes,duration_s,youtube_id,status,created_by)
  values(vid,p_team,trim(p_meta->>'title'),coalesce(p_meta->>'kind','match'),nullif(p_meta->>'played_on','')::date,
    nullif(trim(coalesce(p_meta->>'opponent','')),''),coalesce(p_meta->>'description',''),
    'yt:'||vid::text,0,p_duration,p_yt,'ready',auth.uid());
  perform public.video_people_save(vid,p_meta->'people');
  return vid;
end $function$;

CREATE OR REPLACE FUNCTION public.video_update(p_id uuid, p_meta jsonb)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  if not public.video_can_manage(p_id) then raise exception 'not_coach'; end if;
  perform public.video_meta_check(p_meta);
  update public.videos set title=trim(p_meta->>'title'),kind=coalesce(p_meta->>'kind','match'),
    played_on=nullif(p_meta->>'played_on','')::date,opponent=nullif(trim(coalesce(p_meta->>'opponent','')),''),
    description=coalesce(p_meta->>'description','') where id=p_id;
  perform public.video_people_save(p_id,p_meta->'people');
end $function$;

-- notiser: taggningar i kommentarer + "du är med i videon"
create or replace function public.mentions_list(p_team uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
begin
  if public.team_role(p_team) is null then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
    (select jsonb_build_object('id',m.id::text,'src',m.src,'kind',m.kind,'item_id',m.item_id,'created_at',m.created_at,'seen',m.seen_at is not null,
      'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=m.by_user),
      'body',case m.src when 'v' then (select body from public.video_comments where id=m.comment_id) else (select body from public.feed_comments where id=m.comment_id) end,
      'at',case when m.src='v' then (select at_s from public.video_comments where id=m.comment_id) end,
      'title',case m.kind
        when 'v' then (select title from public.videos where id::text=m.item_id)
        when 't' then (select coalesce(t.data->>'name',t.data->>'title') from public.tactics t where t.id=m.item_id limit 1)
        else (select name from public.exercises where id::text=m.item_id) end) x
    from public.comment_mentions m
    where m.user_id=auth.uid() and m.team_id=p_team and m.created_at>now()-interval '30 days'
    order by m.created_at desc limit 30)
    union all
    (select jsonb_build_object('id','p-'||vp.video_id::text,'src','p','kind','v','item_id',vp.video_id::text,'created_at',vp.created_at,'seen',vp.seen_at is not null,
      'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=vp.by_user),
      'body',v.description,'title',v.title) x
    from public.video_people vp join public.videos v on v.id=vp.video_id
    where vp.user_id=auth.uid() and v.status='ready' and public.video_in_team(v.id,p_team) and vp.created_at>now()-interval '30 days'
    order by vp.created_at desc limit 30)) s),'[]');
end $function$;

drop function if exists public.mentions_seen(uuid,bigint[]);
create or replace function public.mentions_seen(p_team uuid, p_ids bigint[] default null, p_videos uuid[] default null)
returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.comment_mentions set seen_at=now()
  where user_id=auth.uid() and team_id=p_team and seen_at is null and (p_ids is null and p_videos is null or id=any(p_ids));
  update public.video_people x set seen_at=now()
  where x.user_id=auth.uid() and x.seen_at is null and public.video_in_team(x.video_id,p_team)
    and (p_ids is null and p_videos is null or x.video_id=any(p_videos));
end $$;

-- mejl: den som taggade startar utskicket när videon är klar (en gång per person)
create or replace function public.video_people_mail_begin(p_video uuid)
returns uuid[] language sql security definer set search_path to '' as $$
  with u as (update public.video_people x set mailed_at=now()
    where x.video_id=p_video and x.by_user=auth.uid() and x.mailed_at is null and x.created_at>now()-interval '1 day'
      and exists(select 1 from public.videos v where v.id=p_video and v.status='ready')
    returning x.user_id) select coalesce(array_agg(user_id),'{}') from u
$$;
create or replace function public.video_people_mail_data(p_video uuid, p_users uuid[])
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('email',u.email,'first_name',p.first_name,'kind','v','item_id',v.id,
    'by',(select trim(coalesce(first_name,'')||' '||coalesce(last_name,'')) from public.profiles where id=x.by_user),
    'team',t.name,'club',c.name,'title',v.title,'body',v.description,'people',true)),'[]')
  from public.video_people x join public.videos v on v.id=x.video_id join auth.users u on u.id=x.user_id
  left join public.profiles p on p.id=x.user_id join public.teams t on t.id=v.team_id join public.clubs c on c.id=t.club_id
  where x.video_id=p_video and x.user_id=any(p_users) and u.email is not null
$$;
revoke execute on function public.video_people_mail_data(uuid,uuid[]) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.videos_list(p_team uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
declare r text := public.team_role(p_team); mgr boolean; u uuid := auth.uid();
begin
  if r is null then raise exception 'no_access'; end if;
  mgr := r in ('coach','clubadmin');
  return jsonb_build_object(
    'can_upload', true,
    'can_notify', mgr,
    'terms_ok', (select video_terms_at is not null from public.profiles where id=u),
    'quota_gb', (select video_quota_gb from public.teams where id=p_team),
    'used_bytes', public.team_video_used(p_team),
    'videos', coalesce((select jsonb_agg(jsonb_build_object(
        'id',v.id,'team_id',v.team_id,'title',v.title,'kind',v.kind,'played_on',v.played_on,'opponent',v.opponent,
        'description',v.description,'path',v.path,'thumb',v.thumb,'yt',v.youtube_id,'size_bytes',v.size_bytes,'duration_s',v.duration_s,
        'width',v.width,'height',v.height,'status',v.status,'created_at',v.created_at,
        'src_team_name',case when v.team_id<>p_team then (select name from public.teams where id=v.team_id) end,
        'by',(select trim(first_name||' '||last_name) from public.profiles where id=v.created_by),
        'by_p',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=v.created_by),
        'mine',v.created_by=u,
        'people',public.video_people_json(v.id),
        'can_manage',v.team_id=p_team and public.video_can_manage(v.id),
        'can_share',v.team_id=p_team and v.status='ready' and (public.is_club_admin((select club_id from public.teams where id=v.team_id)) or public.is_team_coach(v.team_id)),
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
end $function$;
