-- Alla aktiva medlemmar (även spelare) får lägga till videor. Tränare kan fortfarande ta bort allt (video_can_manage).
-- Mejl till laget (video_notify_begin) är kvar som tränarfunktion.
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
  return vid;
end $function$;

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
