-- Feed: kombinationer (kind 't') och övningar (kind 'x') i flödet får gillar, kommentarer och visningar
-- per lag, precis som videor. Videor har redan egna tabeller (video_likes, video_comments, video_views).
-- Allt nås via security definer-funktioner; tabellerna har RLS utan policyer.

create table if not exists public.feed_likes(
  kind text not null check (kind in ('t','x')),
  item_id text not null check (length(item_id)<=80),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(team_id,kind,item_id,user_id));
create table if not exists public.feed_comments(
  id bigserial primary key,
  kind text not null check (kind in ('t','x')),
  item_id text not null check (length(item_id)<=80),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  edited_at timestamptz);
create index if not exists feed_comments_item on public.feed_comments(team_id,kind,item_id,created_at);
create table if not exists public.feed_views(
  id bigserial primary key,
  kind text not null check (kind in ('t','x')),
  item_id text not null check (length(item_id)<=80),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now());
create index if not exists feed_views_item on public.feed_views(team_id,kind,item_id,user_id,at);
alter table public.feed_likes enable row level security;
alter table public.feed_comments enable row level security;
alter table public.feed_views enable row level security;

-- Får användaren se övningen i laget? Samma regel som tr_ex_get: tränare ser klubbens bank,
-- spelare övningar som laget har lagt till, som finns i ett publicerat pass eller hör till en lagvideo.
create or replace function public.feed_ex_ok(p_team uuid, p_id uuid, r text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.exercises x join public.teams t on t.id=p_team
                where x.id=p_id and (x.club_id=t.club_id or x.club_id is null) and not x.draft)
    and (r in ('coach','clubadmin')
      or exists(select 1 from public.team_exercises where team_id=p_team and exercise_id=p_id)
      or exists(select 1 from public.sessions s, jsonb_array_elements(s.blocks) b where s.team_id=p_team and s.published and b->>'k'='ex' and b->>'ref'=p_id::text)
      or exists(select 1 from public.video_exercises l where l.exercise_id=p_id and public.video_in_team(l.video_id,p_team)))
$$;

-- Finns posten i lagets flöde?
create or replace function public.feed_item_ok(p_team uuid, p_kind text, p_id text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team);
begin
  if r is null then return false; end if;
  if p_kind='t' then
    return exists(select 1 from jsonb_array_elements(public.team_tactics(p_team)) d where d->>'id'=p_id and coalesce((d->>'draft')::boolean,false)=false);
  elsif p_kind='x' then
    if p_id !~ '^[0-9a-f-]{36}$' then return false; end if;
    return public.feed_ex_ok(p_team,p_id::uuid,r);
  end if;
  return false;
end $$;

create or replace function public.feed_stats_json(p_team uuid, p_kind text, p_id text) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'views',(select count(*) from public.feed_views v where v.team_id=p_team and v.kind=p_kind and v.item_id=p_id),
    'likes',(select count(*) from public.feed_likes l where l.team_id=p_team and l.kind=p_kind and l.item_id=p_id),
    'liked',exists(select 1 from public.feed_likes l where l.team_id=p_team and l.kind=p_kind and l.item_id=p_id and l.user_id=auth.uid()),
    'comments',(select count(*) from public.feed_comments c where c.team_id=p_team and c.kind=p_kind and c.item_id=p_id),
    'last_com',(select max(c.created_at) from public.feed_comments c where c.team_id=p_team and c.kind=p_kind and c.item_id=p_id))
$$;

-- Allt flödet behöver utöver videos_list och lagets kombinationer:
-- statistik för kombinationerna, synliga övningar (med animation) och senaste kommentar per video.
create or replace function public.feed_list(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team);
begin
  if r is null then raise exception 'no_access'; end if;
  return jsonb_build_object(
    'tactics', coalesce((select jsonb_object_agg(d->>'id', public.feed_stats_json(p_team,'t',d->>'id')
        || jsonb_build_object('at', coalesce(
             (select x.updated_at from public.tactics x where x.team_id=p_team and x.id=d->>'id'),
             (select x.updated_at from public.tactics x where x.team_id=(d->>'src_team')::uuid and x.id=d->>'src_id'))))
      from jsonb_array_elements(public.team_tactics(p_team)) d where coalesce((d->>'draft')::boolean,false)=false),'{}'),
    'exercises', coalesce((select jsonb_agg(public.ex_json(x,true) || public.feed_stats_json(p_team,'x',x.id::text)
        || jsonb_build_object('at',x.created_at,
             'by_p',(select jsonb_build_object('first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path) from public.profiles p where p.id=x.created_by)))
      from public.exercises x where public.feed_ex_ok(p_team,x.id,r)),'[]'),
    'vlast', coalesce((select jsonb_object_agg(c.video_id, c.m) from (select video_id, max(created_at) m from public.video_comments where team_id=p_team group by video_id) c),'{}'));
end $$;

create or replace function public.feed_like(p_team uuid, p_kind text, p_id text, p_on boolean) returns bigint
language plpgsql security definer set search_path='' as $$
begin
  if not public.feed_item_ok(p_team,p_kind,p_id) then raise exception 'no_access'; end if;
  if p_on then insert into public.feed_likes(kind,item_id,team_id,user_id) values(p_kind,p_id,p_team,auth.uid()) on conflict do nothing;
  else delete from public.feed_likes where team_id=p_team and kind=p_kind and item_id=p_id and user_id=auth.uid(); end if;
  return (select count(*) from public.feed_likes where team_id=p_team and kind=p_kind and item_id=p_id);
end $$;

-- En visning per person och post och halvtimme, så att svep fram och tillbaka inte blåser upp siffran.
create or replace function public.feed_view(p_team uuid, p_kind text, p_id text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.feed_item_ok(p_team,p_kind,p_id) then raise exception 'no_access'; end if;
  if exists(select 1 from public.feed_views where team_id=p_team and kind=p_kind and item_id=p_id and user_id=auth.uid() and at>now()-interval '30 minutes') then return; end if;
  insert into public.feed_views(kind,item_id,team_id,user_id) values(p_kind,p_id,p_team,auth.uid());
end $$;

create or replace function public.feed_comments_list(p_team uuid, p_kind text, p_id text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare mgr boolean := public.team_role(p_team) in ('coach','clubadmin');
begin
  if not public.feed_item_ok(p_team,p_kind,p_id) then raise exception 'no_access'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'body',c.body,'created_at',c.created_at,'edited',c.edited_at is not null,
      'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
      'mine',c.user_id=auth.uid(),'can_delete',c.user_id=auth.uid() or mgr) order by c.created_at)
    from public.feed_comments c left join public.profiles p on p.id=c.user_id
    where c.team_id=p_team and c.kind=p_kind and c.item_id=p_id),'[]');
end $$;

create or replace function public.feed_comment_add(p_team uuid, p_kind text, p_id text, p_body text) returns bigint
language plpgsql security definer set search_path='' as $$
declare i bigint;
begin
  if not public.feed_item_ok(p_team,p_kind,p_id) then raise exception 'no_access'; end if;
  p_body := trim(coalesce(p_body,''));
  if length(p_body)=0 then raise exception 'bad_body'; end if;
  if length(p_body)>1000 then raise exception 'too_large'; end if;
  if (select count(*) from public.feed_comments where user_id=auth.uid() and created_at>now()-interval '1 minute')>=10 then raise exception 'rate_limited'; end if;
  insert into public.feed_comments(kind,item_id,team_id,user_id,body) values(p_kind,p_id,p_team,auth.uid(),p_body) returning id into i;
  return i;
end $$;

create or replace function public.feed_comment_delete(p_id bigint) returns void
language plpgsql security definer set search_path='' as $$
declare c public.feed_comments;
begin
  select * into c from public.feed_comments where id=p_id;
  if c.id is null then raise exception 'not_found'; end if;
  if c.user_id<>auth.uid() and coalesce(public.team_role(c.team_id),'') not in ('coach','clubadmin') then raise exception 'no_access'; end if;
  delete from public.feed_comments where id=p_id;
end $$;

revoke execute on function public.feed_ex_ok(uuid,uuid,text), public.feed_item_ok(uuid,text,text), public.feed_stats_json(uuid,text,text) from public, anon, authenticated;
revoke execute on function public.feed_list(uuid), public.feed_like(uuid,text,text,boolean), public.feed_view(uuid,text,text),
  public.feed_comments_list(uuid,text,text), public.feed_comment_add(uuid,text,text,text), public.feed_comment_delete(bigint) from public, anon;
grant execute on function public.feed_list(uuid), public.feed_like(uuid,text,text,boolean), public.feed_view(uuid,text,text),
  public.feed_comments_list(uuid,text,text), public.feed_comment_add(uuid,text,text,text), public.feed_comment_delete(bigint) to authenticated;
