-- 10: Videor steg 3 – ritningar (tränare/klubbadmin ritar på en tidpunkt, alla i laget ser). Per lag, som kommentarer.
-- shapes = [{k:'a'|'l'|'c'|'f'|'r', c:'r'|'y'|'w', p:[x1,y1,x2,y2,…]}] med koordinater 0–1 i videobilden.
create table if not exists public.video_drawings(
  id bigint generated always as identity primary key,
  video_id uuid not null references public.videos(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  at_s real not null default 0 check (at_s>=0),
  shapes jsonb not null check (jsonb_typeof(shapes)='array'),
  note text not null default '' check (length(note)<=500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now());
create index if not exists video_drawings_vt_idx on public.video_drawings(video_id, team_id);
alter table public.video_drawings enable row level security;

create or replace function public.video_drawings(p_video uuid, p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare mgr boolean := coalesce(public.team_role(p_team),'') in ('coach','clubadmin');
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'at',d.at_s,'shapes',d.shapes,'note',d.note,
      'by',(select trim(first_name||' '||last_name) from public.profiles where id=d.user_id),'can_edit',mgr) order by d.at_s, d.id)
    from public.video_drawings d where d.video_id=p_video and d.team_id=p_team),'[]');
end $$;

create or replace function public.video_drawing_save(p_video uuid, p_team uuid, p_id bigint, p_at real, p_shapes jsonb, p_note text) returns bigint
language plpgsql security definer set search_path='' as $$
declare i bigint; d real;
begin
  if coalesce(public.team_role(p_team),'') not in ('coach','clubadmin') or not public.video_in_team(p_video,p_team) then raise exception 'not_coach'; end if;
  if p_shapes is null or jsonb_typeof(p_shapes)<>'array' or jsonb_array_length(p_shapes)=0 then raise exception 'bad_body'; end if;
  if jsonb_array_length(p_shapes)>80 or length(p_shapes::text)>60000 or length(coalesce(p_note,''))>500 then raise exception 'too_large'; end if;
  select duration_s into d from public.videos where id=p_video;
  if p_id is null then
    if (select count(*) from public.video_drawings where video_id=p_video and team_id=p_team)>=300 then raise exception 'too_large'; end if;
    insert into public.video_drawings(video_id,team_id,user_id,at_s,shapes,note)
    values(p_video,p_team,auth.uid(),greatest(0,least(coalesce(p_at,0),d)),p_shapes,trim(coalesce(p_note,''))) returning id into i;
  else
    update public.video_drawings set shapes=p_shapes, note=trim(coalesce(p_note,'')), updated_at=now()
    where id=p_id and video_id=p_video and team_id=p_team returning id into i;
    if i is null then raise exception 'no_access'; end if;
  end if;
  return i;
end $$;

create or replace function public.video_drawing_delete(p_id bigint) returns void
language plpgsql security definer set search_path='' as $$
begin
  delete from public.video_drawings d where d.id=p_id and coalesce(public.team_role(d.team_id),'') in ('coach','clubadmin');
  if not found then raise exception 'not_coach'; end if;
end $$;

-- Avpublicering tar också bort lagets ritningar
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
    delete from public.video_drawings where video_id=p_video and team_id=p_team;
  end if;
end $$;

revoke execute on function public.video_drawings(uuid,uuid), public.video_drawing_save(uuid,uuid,bigint,real,jsonb,text), public.video_drawing_delete(bigint) from public, anon;
grant execute on function public.video_drawings(uuid,uuid), public.video_drawing_save(uuid,uuid,bigint,real,jsonb,text), public.video_drawing_delete(bigint) to authenticated;
