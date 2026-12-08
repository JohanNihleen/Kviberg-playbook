-- 15: YouTube-länkar som videor (2026-12-08)
-- En video kan vara en uppladdad fil (som förut) eller en länk till YouTube (youtube_id satt).
-- YouTube-videor tar ingen lagring (size_bytes=0), är klara direkt och får vara upp till 12 timmar.
alter table public.videos add column if not exists youtube_id text;
alter table public.videos drop constraint if exists videos_youtube_id_check;
alter table public.videos add constraint videos_youtube_id_check check (youtube_id is null or youtube_id ~ '^[A-Za-z0-9_-]{11}$');
alter table public.videos drop constraint if exists videos_size_bytes_check;
alter table public.videos add constraint videos_size_bytes_check check (
  (youtube_id is null and size_bytes>0 and size_bytes<=2147483648) or (youtube_id is not null and size_bytes=0));
alter table public.videos drop constraint if exists videos_duration_s_check;
alter table public.videos add constraint videos_duration_s_check check (
  duration_s>0 and duration_s<=case when youtube_id is null then 7260 else 43200 end);

create or replace function public.video_add_youtube(p_team uuid, p_meta jsonb, p_yt text, p_duration real)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare r text := public.team_role(p_team); vid uuid := gen_random_uuid();
begin
  if r is null or r not in ('coach','clubadmin') then raise exception 'not_coach'; end if;
  perform public.video_meta_check(p_meta);
  if p_yt is null or p_yt !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'bad_youtube'; end if;
  if p_duration is null or p_duration<=0 then p_duration := 1; end if;
  if p_duration>43200 then raise exception 'too_long'; end if;
  insert into public.videos(id,team_id,title,kind,played_on,opponent,description,path,size_bytes,duration_s,youtube_id,status,created_by)
  values(vid,p_team,trim(p_meta->>'title'),coalesce(p_meta->>'kind','match'),nullif(p_meta->>'played_on','')::date,
    nullif(trim(coalesce(p_meta->>'opponent','')),''),coalesce(p_meta->>'description',''),
    'yt:'||vid::text,0,p_duration,p_yt,'ready',auth.uid());
  return vid;
end $function$;

-- Listorna skickar med youtube-id som 'yt' (samma ställe som 'thumb').
do $$ declare f text; d text; begin
  foreach f in array array['videos_list','tactic_videos','exercise_videos'] loop
    d := pg_get_functiondef(('public.'||f)::regproc);
    if position('''yt'',' in d)=0 then
      execute replace(d, '''thumb'',v.thumb,', '''thumb'',v.thumb,''yt'',v.youtube_id,');
    end if;
  end loop;
end $$;
