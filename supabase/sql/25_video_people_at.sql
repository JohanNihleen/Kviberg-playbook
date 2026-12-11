-- @-taggning av vem som är med i en video: skriver man bara @namn i kommentarsfältet blir det ingen kommentar,
-- personerna taggas i videon i stället. Alla i laget som kan se videon får tagga; borttagning görs av
-- den taggade själv, den som taggade eller den som får hantera videon. Beskrivningen lägger bara till (tar aldrig bort).
create or replace function public.video_people_save(p_video uuid, p_users jsonb)
returns void language plpgsql security definer set search_path to '' as $$
declare t uuid := (select team_id from public.videos where id=p_video);
begin
  if p_users is null or jsonb_typeof(p_users)<>'array' then return; end if;
  insert into public.video_people(video_id,user_id,by_user,seen_at,mailed_at)
  select p_video,m.user_id,auth.uid(),case when m.user_id=auth.uid() then now() end,case when m.user_id=auth.uid() then now() end
  from (select distinct (x #>> '{}') s from jsonb_array_elements(p_users) x limit 30) j
  join public.memberships m on m.team_id=t and m.status='active' and m.user_id::text=j.s
  on conflict do nothing;
end $$;
revoke execute on function public.video_people_save(uuid,jsonb) from public, anon, authenticated;

create or replace function public.video_people_add(p_video uuid, p_team uuid, p_users uuid[])
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  if coalesce(array_length(p_users,1),0)=0 then raise exception 'bad_body'; end if;
  if (select count(*) from public.video_people where video_id=p_video)>=40 then raise exception 'too_large'; end if;
  insert into public.video_people(video_id,user_id,by_user,seen_at,mailed_at)
  select p_video,m.user_id,auth.uid(),case when m.user_id=auth.uid() then now() end,case when m.user_id=auth.uid() then now() end
  from (select distinct unnest(p_users) u limit 10) x
  join public.memberships m on m.team_id=p_team and m.status='active' and m.user_id=x.u
  on conflict do nothing;
  return public.video_people_json(p_video);
end $$;

create or replace function public.video_people_remove(p_video uuid, p_user uuid)
returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  delete from public.video_people x where x.video_id=p_video and x.user_id=p_user
    and (x.user_id=auth.uid() or x.by_user=auth.uid() or public.video_can_manage(p_video));
  if not found then raise exception 'no_access'; end if;
  return public.video_people_json(p_video);
end $$;
