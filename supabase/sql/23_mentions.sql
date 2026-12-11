-- @-taggning i kommentarer (videokommentarer och flödeskommentarer för kombinationer/övningar).
-- Kommentarstexten innehåller "@Förnamn Efternamn"; vilka som taggats sparas i comment_mentions.
create table if not exists public.comment_mentions(
  id bigserial primary key,
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  by_user uuid references auth.users(id) on delete set null,
  src text not null check (src in ('v','f')),          -- v = video_comments, f = feed_comments
  comment_id bigint not null,
  kind text not null check (kind in ('v','t','x')),    -- video, kombination, övning
  item_id text not null,
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  mailed_at timestamptz,
  unique (src, comment_id, user_id)
);
create index if not exists comment_mentions_user on public.comment_mentions(user_id, team_id, created_at desc);
alter table public.comment_mentions enable row level security;

-- borttagen kommentar => borttagen taggning
create or replace function public.mention_gc() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  delete from public.comment_mentions where src=TG_ARGV[0] and comment_id=old.id;
  return old;
end $$;
drop trigger if exists video_comments_mention_gc on public.video_comments;
create trigger video_comments_mention_gc after delete on public.video_comments for each row execute function public.mention_gc('v');
drop trigger if exists feed_comments_mention_gc on public.feed_comments;
create trigger feed_comments_mention_gc after delete on public.feed_comments for each row execute function public.mention_gc('f');

-- intern: spara taggningar (bara aktiva medlemmar i laget, inte en själv, max 10)
create or replace function public.mention_save(p_team uuid, p_src text, p_comment bigint, p_kind text, p_item text, p_users uuid[])
returns void language sql security definer set search_path to '' as $$
  insert into public.comment_mentions(team_id,user_id,by_user,src,comment_id,kind,item_id)
  select p_team, m.user_id, auth.uid(), p_src, p_comment, p_kind, p_item
  from (select distinct unnest(coalesce(p_users,'{}'::uuid[])) u limit 10) x
  join public.memberships m on m.team_id=p_team and m.user_id=x.u and m.status='active'
  where x.u<>auth.uid()
  on conflict do nothing
$$;
revoke execute on function public.mention_save(uuid,text,bigint,text,text,uuid[]) from public, anon, authenticated;
revoke execute on function public.mention_gc() from public, anon, authenticated;

create or replace function public.mention_json(p_src text, p_comment bigint)
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'first_name',p.first_name,'last_name',p.last_name)),'[]')
  from public.comment_mentions c join public.profiles p on p.id=c.user_id where c.src=p_src and c.comment_id=p_comment
$$;
revoke execute on function public.mention_json(text,bigint) from public, anon, authenticated;

-- lagets medlemmar att tagga (alla i laget får se namnen)
create or replace function public.team_people(p_team uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if public.team_role(p_team) is null then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
      'number',m.number,'role',m.role) order by p.first_name, p.last_name)
    from public.memberships m join public.profiles p on p.id=m.user_id
    where m.team_id=p_team and m.status='active' and length(trim(coalesce(p.first_name,'')||coalesce(p.last_name,'')))>0),'[]');
end $$;

-- kommentarer: ny parameter p_mentions (frivillig, så gamla klienter fungerar)
drop function if exists public.video_comment_add(uuid,uuid,real,text);
create or replace function public.video_comment_add(p_video uuid, p_team uuid, p_at real, p_body text, p_mentions uuid[] default null)
returns bigint language plpgsql security definer set search_path to '' as $function$
declare i bigint; d real;
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  if length(trim(coalesce(p_body,'')))=0 then raise exception 'bad_body'; end if;
  if length(trim(p_body))>1000 then raise exception 'too_large'; end if;
  if (select count(*) from public.video_comments where user_id=auth.uid() and created_at>now()-interval '1 minute')>=20 then raise exception 'rate_limited'; end if;
  select duration_s into d from public.videos where id=p_video;
  insert into public.video_comments(video_id,team_id,user_id,at_s,body)
  values(p_video,p_team,auth.uid(),greatest(0,least(coalesce(p_at,0),d)),trim(p_body)) returning id into i;
  perform public.mention_save(p_team,'v',i,'v',p_video::text,p_mentions);
  return i;
end $function$;

drop function if exists public.feed_comment_add(uuid,text,text,text);
create or replace function public.feed_comment_add(p_team uuid, p_kind text, p_id text, p_body text, p_mentions uuid[] default null)
returns bigint language plpgsql security definer set search_path to '' as $function$
declare i bigint;
begin
  if not public.feed_item_ok(p_team,p_kind,p_id) then raise exception 'no_access'; end if;
  p_body := trim(coalesce(p_body,''));
  if length(p_body)=0 then raise exception 'bad_body'; end if;
  if length(p_body)>1000 then raise exception 'too_large'; end if;
  if (select count(*) from public.feed_comments where user_id=auth.uid() and created_at>now()-interval '1 minute')>=10 then raise exception 'rate_limited'; end if;
  insert into public.feed_comments(kind,item_id,team_id,user_id,body) values(p_kind,p_id,p_team,auth.uid(),p_body) returning id into i;
  perform public.mention_save(p_team,'f',i,p_kind,p_id,p_mentions);
  return i;
end $function$;

create or replace function public.video_comments(p_video uuid, p_team uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare mgr boolean := coalesce(public.team_role(p_team),'') in ('coach','clubadmin');
begin
  if not public.video_can_watch(p_video,p_team) then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'at',c.at_s,'body',c.body,'created_at',c.created_at,'edited',c.edited_at is not null,
      'user_id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
      'mine',c.user_id=auth.uid(),'can_delete',c.user_id=auth.uid() or mgr,'mentions',public.mention_json('v',c.id)) order by c.at_s, c.created_at)
    from public.video_comments c join public.profiles p on p.id=c.user_id where c.video_id=p_video and c.team_id=p_team),'[]');
end $function$;

create or replace function public.feed_comments_list(p_team uuid, p_kind text, p_id text)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare mgr boolean := public.team_role(p_team) in ('coach','clubadmin');
begin
  if not public.feed_item_ok(p_team,p_kind,p_id) then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'body',c.body,'created_at',c.created_at,'edited',c.edited_at is not null,
      'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
      'mine',c.user_id=auth.uid(),'can_delete',c.user_id=auth.uid() or mgr,'mentions',public.mention_json('f',c.id)) order by c.created_at)
    from public.feed_comments c left join public.profiles p on p.id=c.user_id
    where c.team_id=p_team and c.kind=p_kind and c.item_id=p_id),'[]');
end $function$;

-- mina taggningar i laget (senaste 30 dagarna)
create or replace function public.mentions_list(p_team uuid)
returns jsonb language plpgsql stable security definer set search_path to '' as $function$
begin
  if public.team_role(p_team) is null then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(x order by x->>'created_at' desc) from (
    select jsonb_build_object('id',m.id,'kind',m.kind,'item_id',m.item_id,'created_at',m.created_at,'seen',m.seen_at is not null,
      'by',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=m.by_user),
      'body',case m.src when 'v' then (select body from public.video_comments where id=m.comment_id) else (select body from public.feed_comments where id=m.comment_id) end,
      'at',case when m.src='v' then (select at_s from public.video_comments where id=m.comment_id) end,
      'title',case m.kind
        when 'v' then (select title from public.videos where id::text=m.item_id)
        when 't' then (select coalesce(t.data->>'name',t.data->>'title') from public.tactics t where t.id=m.item_id limit 1)
        else (select name from public.exercises where id::text=m.item_id) end) x
    from public.comment_mentions m
    where m.user_id=auth.uid() and m.team_id=p_team and m.created_at>now()-interval '30 days'
    order by m.created_at desc limit 30) s),'[]');
end $function$;

create or replace function public.mentions_seen(p_team uuid, p_ids bigint[] default null)
returns void language sql security definer set search_path to '' as $$
  update public.comment_mentions set seen_at=now()
  where user_id=auth.uid() and team_id=p_team and seen_at is null and (p_ids is null or id=any(p_ids))
$$;

-- mejl: den som skrev kommentaren startar utskicket (en gång per taggning, inom 10 min)
create or replace function public.mention_mail_begin(p_src text, p_comment bigint)
returns bigint[] language sql security definer set search_path to '' as $$
  with u as (update public.comment_mentions set mailed_at=now()
    where src=p_src and comment_id=p_comment and by_user=auth.uid() and mailed_at is null and created_at>now()-interval '10 minutes'
    returning id) select coalesce(array_agg(id),'{}') from u
$$;
create or replace function public.mention_mail_data(p_ids bigint[])
returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('email',u.email,'first_name',p.first_name,'kind',m.kind,'item_id',m.item_id,
    'by',(select trim(coalesce(first_name,'')||' '||coalesce(last_name,'')) from public.profiles where id=m.by_user),
    'team',t.name,'club',c.name,
    'body',case m.src when 'v' then (select body from public.video_comments where id=m.comment_id) else (select body from public.feed_comments where id=m.comment_id) end,
    'title',case m.kind
        when 'v' then (select title from public.videos where id::text=m.item_id)
        when 't' then (select coalesce(x.data->>'name',x.data->>'title') from public.tactics x where x.id=m.item_id limit 1)
        else (select name from public.exercises where id::text=m.item_id) end)),'[]')
  from public.comment_mentions m join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id
  join public.teams t on t.id=m.team_id join public.clubs c on c.id=t.club_id
  where m.id=any(p_ids) and u.email is not null
$$;
revoke execute on function public.mention_mail_data(bigint[]) from public, anon, authenticated;
