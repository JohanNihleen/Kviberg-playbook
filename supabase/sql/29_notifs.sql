-- 29: Notiscenter. En samlad lista (senaste 14 dagarna) över det som hänt i laget för den inloggade:
-- olästa chattar, nya pass, övningar, kombinationer, media, taggningar och kommentarer på det man själv lagt upp.
-- "new" = man har inte öppnat posten än (samma regler som märkena i menyn); kommentarer räknas som nya
-- tills man öppnat notiscentret. seen_at = när man senast öppnade notiscentret (styr pluppen på avataren).

create table if not exists public.notif_state(
  user_id uuid not null references auth.users(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  seen_at timestamptz not null default now(),
  primary key(user_id,team_id));
alter table public.notif_state enable row level security;

create or replace function public.notif_list(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
#variable_conflict use_variable
declare u uuid := auth.uid(); r text := public.chat_myrole(p_team); rel boolean; s timestamptz; since timestamptz := now()-interval '14 days';
  today date := (now() at time zone 'Europe/Stockholm')::date;
begin
  if r is null or u is null then raise exception 'no_access'; end if;
  rel := r='relative';
  select seen_at into s from public.notif_state where user_id=u and team_id=p_team;
  return jsonb_build_object('seen_at', s, 'role', r,
    'mentions', case when rel then '[]'::jsonb else public.mentions_list(p_team) end,
    'items', coalesce((select jsonb_agg(x order by x->>'at' desc) from (
      -- chattar med olästa meddelanden
      select jsonb_build_object('k','chat','id',c.id,'at',m.created_at,'n',q.n,'ckind',c.kind,
          'title',case c.kind when 'team' then 'Lagchatt' when 'rel' then 'Anhörigchatt' when 'group' then coalesce(nullif(c.name,''),'Grupp')
            else (select coalesce(nullif(trim(p.first_name||' '||p.last_name),''),'Privat chatt') from public.chat_members cm join public.profiles p on p.id=cm.user_id
                  where cm.conv_id=c.id and cm.user_id<>u limit 1) end,
          'body',case when m.deleted_at is not null then '' when m.image_path is not null and coalesce(m.body,'')='' then '📷 Bild' when m.card is not null and coalesce(m.body,'')='' then 'Delade ett kort' else left(m.body,140) end,
          'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=m.user_id),
          'new',true) x
      from public.chat_convs c
      -- bara chattar där man nämnts med @ i ett oläst meddelande
      cross join lateral (select count(*)::int n, max(mm.id) mid from public.chat_messages mm where mm.conv_id=c.id and mm.deleted_at is null and mm.user_id is distinct from u and not mm.sys
            and u = any(coalesce(mm.mentions,'{}'::uuid[]))
            and mm.created_at>coalesce((select rd.read_at from public.chat_reads rd where rd.conv_id=c.id and rd.user_id=u),now()-interval '7 days')) q
      cross join lateral (select * from public.chat_messages mm where mm.id=q.mid) m
      where c.team_id=p_team and q.n>0 and public.chat_can_read(c.id)
        and (c.kind in ('team','rel') or exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=u))
      union all
      -- träningspass
      select jsonb_build_object('k','pass','id',ss.id,'at',ss.updated_at,'title',coalesce(nullif(ss.title,''),'Träningspass'),
          'day',ss.day,'time',to_char(ss.start_time,'HH24:MI'),'place',ss.place,
          'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=ss.created_by),
          'new',not exists(select 1 from public.session_views v where v.session_id=ss.id and v.user_id=u) and (ss.day is null or ss.day>=today))
      from public.sessions ss
      where not rel and ss.team_id=p_team and ss.published and not ss.template and ss.created_by is distinct from u and ss.updated_at>since
      union all
      -- media
      select jsonb_build_object('k','media','id',v.id,'at',greatest(v.created_at,coalesce((select sh.created_at from public.video_shares sh where sh.video_id=v.id and sh.team_id=p_team),v.created_at)),
          'title',v.title,'media',v.media,
          'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=v.created_by),
          'new',not exists(select 1 from public.video_views w where w.video_id=v.id and w.user_id=u))
      from public.videos v
      where v.status='ready' and v.created_by is distinct from u and public.video_in_team(v.id,p_team)
        and (v.created_at>since or exists(select 1 from public.video_shares sh where sh.video_id=v.id and sh.team_id=p_team and sh.created_at>since))
        and case when rel then public.video_rel_watch(v.id,p_team) else public.video_can_watch(v.id,p_team) end
      union all
      -- övningar
      select jsonb_build_object('k','ex','id',e.id,'at',e.created_at,'title',e.name,
          'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=e.created_by),
          'new',not exists(select 1 from public.feed_views fv where fv.team_id=p_team and fv.kind='x' and fv.item_id=e.id::text and fv.user_id=u))
      from public.exercises e
      where not rel and e.created_at>since and e.created_by is distinct from u and public.feed_ex_ok(p_team,e.id,r)
      union all
      -- kombinationer
      select jsonb_build_object('k','tac','id',d->>'id','at',t.u,'title',coalesce(d->>'name',d->>'title','Kombination'),
          'new',not exists(select 1 from public.feed_views fv where fv.team_id=p_team and fv.kind='t' and fv.item_id=d->>'id' and fv.user_id=u and fv.at>=t.u))
      from jsonb_array_elements(case when rel then '[]'::jsonb else public.team_tactics(p_team) end) d
      cross join lateral (select coalesce(
             (select x.updated_at from public.tactics x where x.team_id=p_team and x.id=d->>'id'),
             (select x.updated_at from public.tactics x where x.team_id=(d->>'src_team')::uuid and x.id=d->>'src_id')) u) t
      where coalesce((d->>'draft')::boolean,false)=false and t.u>since
      union all
      -- kommentarer på mina videor/bilder
      select jsonb_build_object('k','com','id',vc.id,'kind','v','item_id',vc.video_id,'at',vc.created_at,'title',v.title,'body',left(vc.body,140),
          'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=vc.user_id),
          'new',s is null or vc.created_at>s)
      from public.video_comments vc join public.videos v on v.id=vc.video_id
      where not rel and vc.team_id=p_team and v.created_by=u and vc.user_id<>u and vc.created_at>since
      union all
      -- kommentarer på mina övningar i flödet
      select jsonb_build_object('k','com','id',fc.id,'kind','x','item_id',fc.item_id,'at',fc.created_at,'title',e.name,'body',left(fc.body,140),
          'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=fc.user_id),
          'new',s is null or fc.created_at>s)
      from public.feed_comments fc join public.exercises e on e.id::text=fc.item_id
      where not rel and fc.team_id=p_team and fc.kind='x' and e.created_by=u and fc.user_id<>u and fc.created_at>since
    ) z),'[]'));
end $$;

create or replace function public.notif_seen(p_team uuid) returns timestamptz
language plpgsql security definer set search_path='' as $$
declare t timestamptz := now();
begin
  if auth.uid() is null or public.chat_myrole(p_team) is null then raise exception 'no_access'; end if;
  insert into public.notif_state(user_id,team_id,seen_at) values(auth.uid(),p_team,t)
    on conflict (user_id,team_id) do update set seen_at=excluded.seen_at;
  return t;
end $$;

revoke all on function public.notif_list(uuid) from public, anon;
revoke all on function public.notif_seen(uuid) from public, anon;
grant execute on function public.notif_list(uuid) to authenticated;
grant execute on function public.notif_seen(uuid) to authenticated;
