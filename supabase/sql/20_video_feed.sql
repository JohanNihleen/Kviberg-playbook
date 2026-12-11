-- Videoflödet (TikTok-stil): videos_list skickar även uppladdarens namn och profilbild (by_p),
-- så att flödet kan visa en avatar. Bilden läses med samma regler som övriga avatarer (can_see_user).
create or replace function public.videos_list(p_team uuid)
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to ''
as $function$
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
      from public.videos v where public.video_in_team(v.id,p_team) or (mgr and v.team_id=p_team and v.status='uploading')),'[]'));
end $function$;
