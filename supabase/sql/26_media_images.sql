-- Bilder i Media: samma tabell som videor (gilla, kommentera, visningar, taggar, delning fungerar likadant).
-- En bild sparas på team/id.jpg, vilket också är videornas miniatyrsökväg – så bilden är sin egen miniatyr.
alter table public.videos add column if not exists media text not null default 'video';
alter table public.videos drop constraint if exists videos_media_check;
alter table public.videos add constraint videos_media_check check (media in ('video','image'));
alter table public.videos drop constraint if exists videos_duration_s_check;
alter table public.videos add constraint videos_duration_s_check check ((media='image' and duration_s=0)
  or (duration_s>0 and duration_s<=(case when youtube_id is null then 7260 else 43200 end)));

create or replace function public.video_create(p_team uuid, p_meta jsonb, p_size bigint, p_duration real, p_width integer, p_height integer)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare r text := public.team_role(p_team); vid uuid := gen_random_uuid(); q bigint; used bigint;
  img boolean := coalesce(p_meta->>'media','video')='image'; pth text;
begin
  if r is null then raise exception 'no_access'; end if;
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
  insert into public.videos(id,team_id,title,kind,played_on,opponent,description,path,size_bytes,duration_s,width,height,created_by,media)
  values(vid,p_team,trim(p_meta->>'title'),coalesce(p_meta->>'kind','match'),nullif(p_meta->>'played_on','')::date,
    nullif(trim(coalesce(p_meta->>'opponent','')),''),coalesce(p_meta->>'description',''),
    pth,p_size,case when img then 0 else p_duration end,p_width,p_height,auth.uid(),case when img then 'image' else 'video' end);
  perform public.video_people_save(vid,p_meta->'people');
  return jsonb_build_object('id',vid,'path',pth,'thumb_path',p_team::text||'/'||vid::text||'.jpg','media',case when img then 'image' else 'video' end);
end $$;

do $$ declare d text := pg_get_functiondef('public.videos_list'::regproc);
begin
  if position('''media''' in d)=0 then
    d := replace(d,'''thumb'',v.thumb,','''thumb'',v.thumb,''media'',v.media,');
    execute d;
  end if;
end $$;

-- mejlen säger "bild" i stället för "video" när det är en bild
do $$ declare d text;
begin
  d := pg_get_functiondef('public.video_people_mail_data'::regproc);
  if position('''media''' in d)=0 then execute replace(d,'''title'',v.title,','''title'',v.title,''media'',v.media,'); end if;
  d := pg_get_functiondef('public.video_notify_data'::regproc);
  if position('''media''' in d)=0 then execute replace(d,'''title'',v.title,','''title'',v.title,''media'',v.media,'); end if;
end $$;
