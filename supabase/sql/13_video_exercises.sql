-- 13: Övningar i videor (övningsbank steg 4) + läsning av en övning från laget (Träning/videor, alla roller).
create table if not exists public.video_exercises(
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  at_s real check (at_s is null or at_s>=0),
  created_by uuid, created_at timestamptz not null default now());
create index if not exists video_exercises_v_idx on public.video_exercises(video_id);
create index if not exists video_exercises_e_idx on public.video_exercises(exercise_id);
alter table public.video_exercises enable row level security;

-- Kopplade övningar sett från ett lag (bara övningar i lagets klubb eller gemensamma)
create or replace function public.video_exlinks_json(p_video uuid, p_team uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'eid',e.id,'name',e.name,'at',l.at_s) order by l.at_s nulls first, l.id),'[]')
  from public.video_exercises l join public.exercises e on e.id=l.exercise_id
  where l.video_id=p_video and (e.club_id is null or e.club_id=(select club_id from public.teams where id=p_team))
$$;

create or replace function public.video_exlinks(p_video uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  return public.video_exlinks_json(p_video,p_team);
end $$;

create or replace function public.video_exlink_add(p_video uuid, p_ex uuid, p_at real) returns bigint
language plpgsql security definer set search_path='' as $$
declare v public.videos; i bigint;
begin
  select * into v from public.videos where id=p_video and status='ready';
  if v.id is null or not public.video_can_manage(p_video) then raise exception 'not_coach'; end if;
  if not exists(select 1 from public.exercises e where e.id=p_ex and (e.club_id is null or e.club_id=(select club_id from public.teams where id=v.team_id))) then raise exception 'no_exercise'; end if;
  if (select count(*) from public.video_exercises where video_id=p_video)>=200 then raise exception 'too_large'; end if;
  insert into public.video_exercises(video_id,exercise_id,at_s,created_by)
  values(p_video,p_ex,case when p_at is null then null else greatest(0,least(p_at,v.duration_s)) end,auth.uid()) returning id into i;
  return i;
end $$;

create or replace function public.video_exlink_delete(p_id bigint) returns void
language plpgsql security definer set search_path='' as $$
begin
  delete from public.video_exercises l where l.id=p_id and public.video_can_manage(l.video_id);
  if not found then raise exception 'not_coach'; end if;
end $$;

-- Videor i laget där övningen är kopplad ("Videor där vi kör den här")
create or replace function public.exercise_videos(p_team uuid, p_ex uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if public.team_role(p_team) is null then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',v.id,'team_id',v.team_id,'title',v.title,'kind',v.kind,'played_on',v.played_on,
      'opponent',v.opponent,'duration_s',v.duration_s,'thumb',v.thumb,
      'at',(select jsonb_agg(l.at_s order by l.at_s) from public.video_exercises l where l.video_id=v.id and l.exercise_id=p_ex and l.at_s is not null))
      order by coalesce(v.played_on,v.created_at::date) desc)
    from public.videos v where public.video_in_team(v.id,p_team)
      and exists(select 1 from public.video_exercises l where l.video_id=v.id and l.exercise_id=p_ex)),'[]');
end $$;

-- En övning sedd från laget: tränare/klubbadmin alla i klubbens bank; spelare bara övningar som laget använder
-- (Lagets övningar, publicerade pass eller kopplade till lagets videor)
create or replace function public.tr_ex_get(p_team uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team); c uuid; e public.exercises;
begin
  if r is null then raise exception 'no_access'; end if;
  select club_id into c from public.teams where id=p_team;
  select * into e from public.exercises x where x.id=p_id and (x.club_id=c or x.club_id is null);
  if e.id is null then raise exception 'no_exercise'; end if;
  if r not in ('coach','clubadmin') and not (
       exists(select 1 from public.team_exercises where team_id=p_team and exercise_id=p_id)
    or exists(select 1 from public.sessions s, jsonb_array_elements(s.blocks) b where s.team_id=p_team and s.published and b->>'k'='ex' and b->>'ref'=p_id::text)
    or exists(select 1 from public.video_exercises l where l.exercise_id=p_id and public.video_in_team(l.video_id,p_team))) then
    raise exception 'no_exercise';
  end if;
  return public.ex_json(e,true);
end $$;

revoke execute on function public.video_exlinks_json(uuid,uuid) from public, anon, authenticated;
revoke execute on function public.video_exlinks(uuid,uuid), public.video_exlink_add(uuid,uuid,real), public.video_exlink_delete(bigint), public.exercise_videos(uuid,uuid), public.tr_ex_get(uuid,uuid) from public, anon;
grant execute on function public.video_exlinks(uuid,uuid), public.video_exlink_add(uuid,uuid,real), public.video_exlink_delete(bigint), public.exercise_videos(uuid,uuid), public.tr_ex_get(uuid,uuid) to authenticated;
