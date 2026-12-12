-- Gruppchatt (Johan 2026-12-12, docs/chatt-anhoriga-spec.md)
-- Lagchatt (tränare+spelare), anhörigchatt (tränare+anhöriga), egna grupper och privata chattar.
-- All åtkomst går via SECURITY DEFINER-funktioner. chat_messages har en SELECT-policy bara för realtid.

create table if not exists public.chat_convs(
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  kind text not null check (kind in ('team','rel','group','dm')),
  name text check (name is null or length(name) between 1 and 60),
  created_by uuid references public.profiles(id) on delete set null,
  dm_key text,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now());
create unique index if not exists chat_convs_fixed on public.chat_convs(team_id,kind) where kind in ('team','rel');
create unique index if not exists chat_convs_dm on public.chat_convs(team_id,dm_key) where kind='dm';
create index if not exists chat_convs_team on public.chat_convs(team_id);

create table if not exists public.chat_members(
  conv_id uuid not null references public.chat_convs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key(conv_id,user_id));
create index if not exists chat_members_user on public.chat_members(user_id);

create table if not exists public.chat_reads(
  conv_id uuid not null references public.chat_convs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key(conv_id,user_id));

create table if not exists public.chat_messages(
  id bigint generated always as identity primary key,
  conv_id uuid not null references public.chat_convs(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  sys boolean not null default false,
  body text not null default '' check (length(body)<=4000),
  reply_to bigint references public.chat_messages(id) on delete set null,
  mentions uuid[],
  card jsonb,
  image_path text,
  image_w int, image_h int,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  deleted_by text check (deleted_by in ('self','coach')),
  touched_at timestamptz not null default now());
create index if not exists chat_messages_conv on public.chat_messages(conv_id,id desc);
create index if not exists chat_messages_created on public.chat_messages(created_at);

create table if not exists public.chat_reactions(
  msg_id bigint not null references public.chat_messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍','❤️','😂','😮','😢','🔥','👏')),
  created_at timestamptz not null default now(),
  primary key(msg_id,user_id,emoji));

create table if not exists public.chat_reports(
  id bigint generated always as identity primary key,
  msg_id bigint not null references public.chat_messages(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  reporter uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  unique(msg_id,reporter));

-- chattbilder som ska tas bort ur lagringen (borttagna meddelanden, gallring efter 12 månader)
create table if not exists public.chat_orphans(path text primary key, team_id uuid not null, created_at timestamptz not null default now());
create table if not exists public.chat_gc_runs(id int primary key default 1 check (id=1), at timestamptz not null default now());
insert into public.chat_gc_runs(id,at) values (1,now()-interval '1 day') on conflict do nothing;

alter table public.chat_convs enable row level security;
alter table public.chat_members enable row level security;
alter table public.chat_reads enable row level security;
alter table public.chat_messages enable row level security;
alter table public.chat_reactions enable row level security;
alter table public.chat_reports enable row level security;
alter table public.chat_orphans enable row level security;
alter table public.chat_gc_runs enable row level security;

-- ---------- roller och regler ----------
-- den inloggades roll i laget: coach / clubadmin / player / relative / null
create or replace function public.chat_myrole(p_team uuid) returns text
language sql stable security definer set search_path='' as $$
  select coalesce(public.team_role(p_team), case when public.team_rel(p_team) then 'relative' end)
$$;
-- en annan persons roll i laget (bara aktiva medlemskap)
create or replace function public.chat_role_of(p_team uuid, p_user uuid) returns text
language sql stable security definer set search_path='' as $$
  select m.role from public.memberships m where m.team_id=p_team and m.user_id=p_user and m.status='active'
$$;
create or replace function public.chat_has_coach(p_team uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.memberships where team_id=p_team and role='coach' and status='active')
$$;
-- vem får skriva privat med vem (spec §5). U13-spelare skriver aldrig privat.
create or replace function public.chat_pair_ok(p_youth boolean, a text, b text) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(a in ('coach','player','relative') and b in ('coach','player','relative')
    and not (p_youth and (a='player' or b='player'))
    and not ((a='player' and b='relative') or (a='relative' and b='player')), false)
$$;
-- får den här personen läggas till i en grupp av någon med rollen p_by?
create or replace function public.chat_group_ok(p_youth boolean, p_by text, b text) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(b in ('coach','player','relative') and not (p_youth and b='player')
    and (p_by='coach' or public.chat_pair_ok(p_youth,p_by,b)), false)
$$;

create or replace function public.chat_can_read(p_conv uuid) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare c public.chat_convs; r text; y boolean;
begin
  select * into c from public.chat_convs where id=p_conv;
  if not found then return false; end if;
  r := public.chat_myrole(c.team_id);
  if r is null then return false; end if;
  select youth into y from public.teams where id=c.team_id;
  if c.kind='team' then return r in ('coach','clubadmin') or (r='player' and (not y or public.chat_has_coach(c.team_id)));
  elsif c.kind='rel' then return r in ('coach','clubadmin','relative');
  elsif y and r='player' then return false;
  elsif c.kind='group' then return r='coach' or exists(select 1 from public.chat_members where conv_id=p_conv and user_id=auth.uid());
  else return exists(select 1 from public.chat_members where conv_id=p_conv and user_id=auth.uid());
  end if;
end $$;

create or replace function public.chat_can_post(p_conv uuid) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare c public.chat_convs; r text; y boolean; o uuid;
begin
  select * into c from public.chat_convs where id=p_conv;
  if not found then return false; end if;
  r := public.chat_myrole(c.team_id);
  if r is null then return false; end if;
  select youth into y from public.teams where id=c.team_id;
  if c.kind='team' then return r='coach' or (r='player' and (not y or public.chat_has_coach(c.team_id)));
  elsif c.kind='rel' then return r in ('coach','relative');
  elsif y and r='player' then return false;
  elsif not exists(select 1 from public.chat_members where conv_id=p_conv and user_id=auth.uid()) then return false;
  elsif c.kind='group' then return r in ('coach','player','relative');
  else
    select user_id into o from public.chat_members where conv_id=p_conv and user_id<>auth.uid() limit 1;
    return o is not null and public.chat_pair_ok(y,r,public.chat_role_of(c.team_id,o));
  end if;
end $$;

-- kan det finnas anhöriga i chatten? (då får bara publika videor delas som kort)
create or replace function public.chat_has_rel(p_conv uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.chat_convs c where c.id=p_conv and (c.kind='rel'
    or exists(select 1 from public.chat_members cm join public.memberships m on m.team_id=c.team_id and m.user_id=cm.user_id
              where cm.conv_id=c.id and m.role='relative')))
$$;

-- delat kort ur appen, sett från den inloggades håll
create or replace function public.chat_card_json(p_team uuid, p_card jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare k text := p_card->>'k'; i text := p_card->>'id'; v public.videos; s public.sessions; t jsonb; r text;
begin
  if p_card is null then return null; end if;
  r := public.chat_myrole(p_team);
  if k='v' and i ~ '^[0-9a-f-]{36}$' then
    select * into v from public.videos where id=i::uuid;
    if found and (public.video_can_watch(v.id,p_team) or public.video_rel_watch(v.id,p_team)) then
      return jsonb_build_object('k','v','id',v.id,'ok',true,'title',v.title,'media',v.media,'yt',v.youtube_id,'thumb',case when v.thumb then v.team_id::text||'/'||v.id::text||'.jpg' end,
        'duration_s',v.duration_s,'public',v.public,'played_on',v.played_on);
    end if;
  elsif k='t' and r in ('coach','clubadmin','player') then
    select d into t from jsonb_array_elements(public.team_tactics(p_team)) d where d->>'id'=i and coalesce((d->>'draft')::boolean,false)=false limit 1;
    if t is not null then return jsonb_build_object('k','t','id',i,'ok',true,'title',t->>'name','call',t->>'call','type',t->>'type'); end if;
  elsif k='p' and r in ('coach','clubadmin','player') and i ~ '^[0-9a-f-]{36}$' then
    select * into s from public.sessions where id=i::uuid and team_id=p_team and not template and (published or r in ('coach','clubadmin'));
    if found then return jsonb_build_object('k','p','id',s.id,'ok',true,'title',coalesce(nullif(s.title,''),'Träningspass'),'day',s.day,'start',to_char(s.start_time,'HH24:MI'),'place',s.place); end if;
  end if;
  return jsonb_build_object('k',k,'id',i,'ok',false);
end $$;

create or replace function public.chat_person_json(p_team uuid, p_user uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'first_name',p.first_name,'last_name',p.last_name,'avatar_path',p.avatar_path,
    'role',(select m.role from public.memberships m where m.team_id=p_team and m.user_id=p.id and m.status='active'),
    'kids',(select jsonb_agg(k.first_name order by k.first_name) from public.relative_links l join public.profiles k on k.id=l.player_id
            where l.team_id=p_team and l.relative_id=p.id))
  from public.profiles p where p.id=p_user
$$;

-- ---------- gallring: meddelanden äldre än 12 månader (körs högst var sjätte timme, från chat_list) ----------
create or replace function public.chat_gc() returns void
language plpgsql security definer set search_path='' as $$
begin
  update public.chat_gc_runs set at=now() where id=1 and at<now()-interval '6 hours';
  if not found then return; end if;
  delete from public.chat_messages where created_at<now()-interval '12 months';
  delete from public.chat_reports where handled_at is not null and handled_at<now()-interval '12 months';
end $$;

-- borttagna bilder läggs i kö för att tas bort ur lagringen
create or replace function public.chat_msg_gone() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.image_path is not null then
    insert into public.chat_orphans(path,team_id) select old.image_path, c.team_id from public.chat_convs c where c.id=old.conv_id
    on conflict do nothing;
  end if;
  return old;
end $$;
drop trigger if exists chat_msg_gone on public.chat_messages;
create trigger chat_msg_gone before delete on public.chat_messages for each row execute function public.chat_msg_gone();

-- ---------- översikten: alla chattar jag ser i laget ----------
create or replace function public.chat_list(p_team uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r text := public.chat_myrole(p_team); u uuid := auth.uid(); y boolean;
begin
  if r is null then raise exception 'no_access'; end if;
  perform public.chat_gc();
  insert into public.chat_convs(team_id,kind) values (p_team,'team') on conflict (team_id,kind) where kind in ('team','rel') do nothing;
  insert into public.chat_convs(team_id,kind) values (p_team,'rel') on conflict (team_id,kind) where kind in ('team','rel') do nothing;
  select youth into y from public.teams where id=p_team;
  return jsonb_build_object('role',r,'youth',y,'has_coach',public.chat_has_coach(p_team),'me',u,
    'convs',coalesce((select jsonb_agg(x order by x->>'last_at' desc) from (
      select jsonb_build_object('id',c.id,'kind',c.kind,'name',c.name,'created_by',c.created_by,'last_at',c.last_at,
        'member',c.kind in ('team','rel') or exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=u),
        'can_post',public.chat_can_post(c.id),
        'members',case when c.kind in ('group','dm') then (select jsonb_agg(public.chat_person_json(p_team,cm.user_id) order by cm.added_at) from public.chat_members cm where cm.conv_id=c.id) end,
        'last',(select jsonb_build_object('id',m.id,'body',left(m.body,120),'sys',m.sys,'img',m.image_path is not null,'card',m.card is not null,'deleted',m.deleted_at is not null,
            'at',m.created_at,'by',(select p.first_name from public.profiles p where p.id=m.user_id),'mine',m.user_id=u)
          from public.chat_messages m where m.conv_id=c.id order by m.id desc limit 1),
        'unread',case when c.kind in ('team','rel') or exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=u) then
          (select count(*) from public.chat_messages m where m.conv_id=c.id and m.deleted_at is null and m.user_id is distinct from u and not m.sys
            and m.created_at>coalesce((select rd.read_at from public.chat_reads rd where rd.conv_id=c.id and rd.user_id=u),now()-interval '7 days')) else 0 end,
        'mention',exists(select 1 from public.chat_messages m where m.conv_id=c.id and m.deleted_at is null and u=any(m.mentions)
            and m.created_at>coalesce((select rd.read_at from public.chat_reads rd where rd.conv_id=c.id and rd.user_id=u),now()-interval '7 days'))) x
      from public.chat_convs c where c.team_id=p_team and public.chat_can_read(c.id)) s),'[]'),
    'people',coalesce((select jsonb_agg(public.chat_person_json(p_team,m.user_id) || jsonb_build_object(
        'dm_ok',public.chat_pair_ok(y,r,m.role),'group_ok',public.chat_group_ok(y,r,m.role)) order by p.first_name,p.last_name)
      from public.memberships m join public.profiles p on p.id=m.user_id
      where m.team_id=p_team and m.status='active' and m.user_id<>u),'[]'),
    'orphans',case when r in ('coach','clubadmin') then coalesce((select jsonb_agg(o.path) from (select path from public.chat_orphans where team_id=p_team limit 50) o),'[]') else '[]'::jsonb end);
end $$;

-- antal olästa (märket på fliken Chatt)
create or replace function public.chat_unread(p_team uuid) returns integer
language sql stable security definer set search_path='' as $$
  select coalesce(sum((select count(*) from public.chat_messages m where m.conv_id=c.id and m.deleted_at is null and m.user_id is distinct from auth.uid() and not m.sys
      and m.created_at>coalesce((select rd.read_at from public.chat_reads rd where rd.conv_id=c.id and rd.user_id=auth.uid()),now()-interval '7 days'))),0)::int
  from public.chat_convs c where c.team_id=p_team and public.chat_can_read(c.id)
    and (c.kind in ('team','rel') or exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=auth.uid()))
$$;

-- ---------- meddelanden ----------
create or replace function public.chat_messages_list(p_conv uuid, p_before bigint default null, p_after bigint default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare c public.chat_convs; u uuid := auth.uid(); mod boolean;
begin
  if not public.chat_can_read(p_conv) then raise exception 'no_access'; end if;
  select * into c from public.chat_convs where id=p_conv;
  mod := c.kind<>'dm' and coalesce(public.team_role(c.team_id),'') in ('coach','clubadmin');
  return coalesce((select jsonb_agg(x order by (x->>'id')::bigint) from (
    select jsonb_build_object('id',m.id,'sys',m.sys,'body',case when m.deleted_at is null then m.body else '' end,
      'by',case when m.user_id is not null then public.chat_person_json(c.team_id,m.user_id) end,
      'mine',m.user_id=u,'at',m.created_at,'edited',m.edited_at is not null,
      'deleted',m.deleted_by,'mentions',case when m.deleted_at is null then (select jsonb_agg(jsonb_build_object('id',p.id,'first_name',p.first_name,'last_name',p.last_name)) from public.profiles p where p.id=any(m.mentions)) end,
      'card',case when m.deleted_at is null then public.chat_card_json(c.team_id,m.card) end,
      'img',case when m.deleted_at is null then m.image_path end,'w',m.image_w,'h',m.image_h,
      'reply',(select jsonb_build_object('id',q.id,'body',case when q.deleted_at is null then left(q.body,140) else '' end,'deleted',q.deleted_at is not null,
          'img',q.image_path is not null and q.deleted_at is null,'card',q.card is not null and q.deleted_at is null,
          'by',(select p.first_name from public.profiles p where p.id=q.user_id)) from public.chat_messages q where q.id=m.reply_to),
      'reactions',coalesce((select jsonb_agg(jsonb_build_object('e',e.emoji,'n',e.n,'mine',e.mine) order by e.first) from (
          select emoji, count(*) n, bool_or(user_id=u) mine, min(created_at) first from public.chat_reactions where msg_id=m.id group by emoji) e),'[]'),
      'can_edit',m.user_id=u and m.deleted_at is null and not m.sys and m.created_at>now()-interval '15 minutes',
      'can_delete',m.deleted_at is null and not m.sys and (m.user_id=u or mod),
      'touched',m.touched_at) x
    from public.chat_messages m
    where m.conv_id=p_conv and (p_before is null or m.id<p_before) and (p_after is null or m.id>p_after)
    order by m.id desc limit case when p_after is null then 60 else 200 end) s),'[]');
end $$;

create or replace function public.chat_read(p_conv uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not public.chat_can_read(p_conv) then return; end if;
  insert into public.chat_reads(conv_id,user_id,read_at) values (p_conv,auth.uid(),now())
  on conflict (conv_id,user_id) do update set read_at=now();
end $$;

-- bildsökväg: lag/chatt/uppladdare/fil.jpg
create or replace function public.chat_path_ok(p_name text, p_conv uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9_-]{6,64}\.jpg$'
    and split_part(p_name,'/',2)=p_conv::text
    and split_part(p_name,'/',1)=(select team_id::text from public.chat_convs where id=p_conv)
    and split_part(p_name,'/',3)=auth.uid()::text
$$;

create or replace function public.chat_send(p_conv uuid, p_body text, p_reply bigint default null, p_mentions uuid[] default null,
  p_card jsonb default null, p_image text default null, p_w int default null, p_h int default null) returns bigint
language plpgsql security definer set search_path='' as $$
declare c public.chat_convs; b text := btrim(coalesce(p_body,'')); cj jsonb; nid bigint; r text;
begin
  if not public.chat_can_post(p_conv) then raise exception 'no_access'; end if;
  select * into c from public.chat_convs where id=p_conv;
  r := public.chat_myrole(c.team_id);
  if length(b)>4000 then raise exception 'too_large'; end if;
  if b='' and p_card is null and p_image is null then raise exception 'bad_body'; end if;
  if (select count(*) from public.chat_messages where user_id=auth.uid() and created_at>now()-interval '1 minute')>=30 then raise exception 'rate_limited'; end if;
  if p_image is not null then
    if r not in ('coach','clubadmin') then raise exception 'no_access'; end if;
    if not public.chat_path_ok(p_image,p_conv) or not exists(select 1 from storage.objects where bucket_id='chat' and name=p_image) then raise exception 'not_uploaded'; end if;
  end if;
  if p_card is not null then
    if p_card->>'k' not in ('v','t','p') then raise exception 'bad_card'; end if;
    cj := public.chat_card_json(c.team_id,p_card);
    if not coalesce((cj->>'ok')::boolean,false) then raise exception 'bad_card'; end if;
    if public.chat_has_rel(p_conv) and not (cj->>'k'='v' and coalesce((cj->>'public')::boolean,false)) then raise exception 'card_rel'; end if;
    p_card := jsonb_build_object('k',p_card->>'k','id',p_card->>'id');
  end if;
  if p_reply is not null and not exists(select 1 from public.chat_messages where id=p_reply and conv_id=p_conv) then p_reply := null; end if;
  insert into public.chat_messages(conv_id,user_id,body,reply_to,mentions,card,image_path,image_w,image_h)
  values (p_conv,auth.uid(),b,p_reply,
    (select array_agg(distinct x) from (select unnest(coalesce(p_mentions,'{}'::uuid[])) x limit 20) q where x<>auth.uid()),
    p_card,p_image,case when p_image is not null then least(greatest(coalesce(p_w,0),0),10000) end,case when p_image is not null then least(greatest(coalesce(p_h,0),0),10000) end)
  returning chat_messages.id into nid;
  update public.chat_convs set last_at=now() where chat_convs.id=p_conv;
  insert into public.chat_reads(conv_id,user_id,read_at) values (p_conv,auth.uid(),now()) on conflict (conv_id,user_id) do update set read_at=now();
  return nid;
end $$;

create or replace function public.chat_edit(p_id bigint, p_body text) returns void
language plpgsql security definer set search_path='' as $$
declare m public.chat_messages; b text := btrim(coalesce(p_body,''));
begin
  select * into m from public.chat_messages where id=p_id;
  if not found or m.user_id is distinct from auth.uid() or m.deleted_at is not null or m.sys then raise exception 'no_access'; end if;
  if m.created_at<now()-interval '15 minutes' then raise exception 'edit_late'; end if;
  if length(b)>4000 then raise exception 'too_large'; end if;
  if b='' and m.card is null and m.image_path is null then raise exception 'bad_body'; end if;
  update public.chat_messages set body=b, edited_at=now(), touched_at=now() where id=p_id;
end $$;

-- ta bort: egna alltid; tränare/klubbadmin i lagets chattar och grupper (inte privata)
create or replace function public.chat_delete(p_id bigint) returns text
language plpgsql security definer set search_path='' as $$
declare m public.chat_messages; c public.chat_convs; dby text;
begin
  select * into m from public.chat_messages where id=p_id;
  if not found or m.deleted_at is not null or m.sys then raise exception 'no_access'; end if;
  select * into c from public.chat_convs where id=m.conv_id;
  if m.user_id=auth.uid() then dby:='self';
  elsif c.kind<>'dm' and coalesce(public.team_role(c.team_id),'') in ('coach','clubadmin') and public.chat_can_read(c.id) then dby:='coach';
  else raise exception 'no_access'; end if;
  if m.image_path is not null then insert into public.chat_orphans(path,team_id) values (m.image_path,c.team_id) on conflict do nothing; end if;
  update public.chat_messages set deleted_at=now(), deleted_by=dby, body='', card=null, mentions=null, image_path=null, touched_at=now() where id=p_id;
  delete from public.chat_reactions where msg_id=p_id;
  return m.image_path;
end $$;

create or replace function public.chat_react(p_id bigint, p_emoji text, p_on boolean) returns void
language plpgsql security definer set search_path='' as $$
declare m public.chat_messages;
begin
  select * into m from public.chat_messages where id=p_id;
  if not found or m.deleted_at is not null or not public.chat_can_post(m.conv_id) then raise exception 'no_access'; end if;
  if p_on then insert into public.chat_reactions(msg_id,user_id,emoji) values (p_id,auth.uid(),p_emoji) on conflict do nothing;
  else delete from public.chat_reactions where msg_id=p_id and user_id=auth.uid() and emoji=p_emoji; end if;
  update public.chat_messages set touched_at=now() where id=p_id;
end $$;

create or replace function public.chat_report(p_id bigint) returns void
language plpgsql security definer set search_path='' as $$
declare m public.chat_messages;
begin
  select * into m from public.chat_messages where id=p_id;
  if not found or m.deleted_at is not null or m.sys or m.user_id=auth.uid() or not public.chat_can_read(m.conv_id) then raise exception 'no_access'; end if;
  insert into public.chat_reports(msg_id,team_id,reporter) select p_id,c.team_id,auth.uid() from public.chat_convs c where c.id=m.conv_id
  on conflict do nothing;
end $$;

create or replace function public.chat_reports_json(p_team uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'msg_id',m.id,'body',m.body,'img',m.image_path is not null,'deleted',m.deleted_at is not null,
      'at',m.created_at,'reported_at',r.created_at,'kind',c.kind,'name',c.name,
      'by',public.chat_person_json(p_team,m.user_id),'reporter',public.chat_person_json(p_team,r.reporter)) order by r.created_at desc),'[]')
  from public.chat_reports r join public.chat_messages m on m.id=r.msg_id join public.chat_convs c on c.id=m.conv_id
  where r.team_id=p_team and r.handled_at is null
$$;

-- tränaren hanterar en anmälan: bara markera som hanterad, eller ta bort meddelandet
create or replace function public.chat_report_handle(p_report bigint, p_delete boolean) returns void
language plpgsql security definer set search_path='' as $$
declare r public.chat_reports;
begin
  select * into r from public.chat_reports where id=p_report;
  if not found or coalesce(public.team_role(r.team_id),'') not in ('coach','clubadmin') then raise exception 'no_access'; end if;
  if p_delete then
    insert into public.chat_orphans(path,team_id) select image_path,r.team_id from public.chat_messages where id=r.msg_id and image_path is not null on conflict do nothing;
    update public.chat_messages set deleted_at=now(), deleted_by='coach', body='', card=null, mentions=null, image_path=null, touched_at=now()
      where id=r.msg_id and deleted_at is null;
  end if;
  update public.chat_reports set handled_at=now() where msg_id=r.msg_id and handled_at is null;
end $$;

-- ---------- privata chattar och grupper ----------
create or replace function public.chat_dm_open(p_team uuid, p_user uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare y boolean; k text; cid uuid;
begin
  if p_user=auth.uid() then raise exception 'bad_body'; end if;
  select youth into y from public.teams where id=p_team;
  if not public.chat_pair_ok(y,public.chat_myrole(p_team),public.chat_role_of(p_team,p_user)) then raise exception 'no_access'; end if;
  k := least(auth.uid()::text,p_user::text)||':'||greatest(auth.uid()::text,p_user::text);
  select id into cid from public.chat_convs where team_id=p_team and kind='dm' and dm_key=k;
  if cid is null then
    insert into public.chat_convs(team_id,kind,dm_key,created_by) values (p_team,'dm',k,auth.uid()) returning id into cid;
  end if;
  insert into public.chat_members(conv_id,user_id) values (cid,auth.uid()),(cid,p_user) on conflict do nothing;
  return cid;
end $$;

create or replace function public.chat_sys(p_conv uuid, p_body text) returns void
language sql security definer set search_path='' as $$
  insert into public.chat_messages(conv_id,user_id,sys,body) values (p_conv,auth.uid(),true,left(p_body,400));
  update public.chat_convs set last_at=now() where id=p_conv;
$$;

create or replace function public.chat_names(p_users uuid[]) returns text
language sql stable security definer set search_path='' as $$
  select string_agg(trim(first_name||' '||last_name),', ' order by first_name) from public.profiles where id=any(p_users)
$$;

create or replace function public.chat_group_create(p_team uuid, p_name text, p_users uuid[]) returns uuid
language plpgsql security definer set search_path='' as $$
declare r text := public.chat_myrole(p_team); y boolean; cid uuid; n text := btrim(coalesce(p_name,'')); bad int; ids uuid[];
begin
  select youth into y from public.teams where id=p_team;
  if r not in ('coach','player','relative') or (y and r='player') then raise exception 'no_access'; end if;
  if n='' or length(n)>60 then raise exception 'bad_name'; end if;
  select array_agg(distinct x) into ids from unnest(coalesce(p_users,'{}'::uuid[])) x where x<>auth.uid();
  if coalesce(array_length(ids,1),0)=0 then raise exception 'bad_body'; end if;
  if array_length(ids,1)>60 then raise exception 'too_large'; end if;
  select count(*) into bad from unnest(ids) x where not public.chat_group_ok(y,r,public.chat_role_of(p_team,x));
  if bad>0 then raise exception 'group_rule'; end if;
  if (select count(*) from public.chat_convs where created_by=auth.uid() and kind='group' and created_at>now()-interval '1 hour')>=10 then raise exception 'rate_limited'; end if;
  insert into public.chat_convs(team_id,kind,name,created_by) values (p_team,'group',n,auth.uid()) returning id into cid;
  insert into public.chat_members(conv_id,user_id) select cid,x from unnest(ids||auth.uid()) x on conflict do nothing;
  perform public.chat_sys(cid,'skapade gruppen');
  return cid;
end $$;

-- byt namn, lägg till, ta bort. Skaparen och tränare/klubbadmin; den som vill lämna tar bort sig själv.
create or replace function public.chat_group_update(p_conv uuid, p_name text default null, p_add uuid[] default null, p_remove uuid[] default null) returns void
language plpgsql security definer set search_path='' as $$
declare c public.chat_convs; r text; y boolean; boss boolean; mod boolean; n text := btrim(coalesce(p_name,'')); bad int; ids uuid[]; rm uuid[];
begin
  select * into c from public.chat_convs where id=p_conv and kind='group';
  if not found then raise exception 'no_access'; end if;
  r := public.chat_myrole(c.team_id);
  select youth into y from public.teams where id=c.team_id;
  mod := coalesce(public.team_role(c.team_id),'') in ('coach','clubadmin');
  boss := mod or (c.created_by=auth.uid() and exists(select 1 from public.chat_members where conv_id=p_conv and user_id=auth.uid()));
  if n<>'' then
    if not boss then raise exception 'no_access'; end if;
    if length(n)>60 then raise exception 'bad_name'; end if;
    if n is distinct from c.name then update public.chat_convs set name=n where id=p_conv; perform public.chat_sys(p_conv,'bytte namn på gruppen till '||n); end if;
  end if;
  if coalesce(array_length(p_add,1),0)>0 then
    if not boss or r not in ('coach','player','relative') then raise exception 'no_access'; end if;
    select array_agg(distinct x) into ids from unnest(p_add) x where not exists(select 1 from public.chat_members where conv_id=p_conv and user_id=x);
    if coalesce(array_length(ids,1),0)>0 then
      select count(*) into bad from unnest(ids) x where not public.chat_group_ok(y,r,public.chat_role_of(c.team_id,x));
      if bad>0 then raise exception 'group_rule'; end if;
      if (select count(*) from public.chat_members where conv_id=p_conv)+array_length(ids,1)>61 then raise exception 'too_large'; end if;
      insert into public.chat_members(conv_id,user_id) select p_conv,x from unnest(ids) x on conflict do nothing;
      perform public.chat_sys(p_conv,'lade till '||public.chat_names(ids));
    end if;
  end if;
  if coalesce(array_length(p_remove,1),0)>0 then
    if not boss and not (array_length(p_remove,1)=1 and p_remove[1]=auth.uid()) then raise exception 'no_access'; end if;
    select array_agg(user_id) into rm from public.chat_members where conv_id=p_conv and user_id=any(p_remove);
    if coalesce(array_length(rm,1),0)>0 then
      delete from public.chat_members where conv_id=p_conv and user_id=any(rm);
      perform public.chat_sys(p_conv,case when rm=array[auth.uid()] then 'lämnade gruppen' else 'tog bort '||public.chat_names(rm) end);
    end if;
  end if;
end $$;

-- stäng (ta bort) en grupp: skaparen eller tränare/klubbadmin
create or replace function public.chat_group_close(p_conv uuid) returns void
language plpgsql security definer set search_path='' as $$
declare c public.chat_convs;
begin
  select * into c from public.chat_convs where id=p_conv and kind='group';
  if not found then raise exception 'no_access'; end if;
  if not (coalesce(public.team_role(c.team_id),'') in ('coach','clubadmin') or c.created_by=auth.uid()) then raise exception 'no_access'; end if;
  delete from public.chat_convs where id=p_conv;
end $$;

-- ---------- bilder i chatten (privat bucket) ----------
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('chat','chat',false,5242880,array['image/jpeg'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create or replace function public.chat_obj_read(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select case when p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/' then public.chat_can_read(split_part(p_name,'/',2)::uuid) else false end
$$;
create or replace function public.chat_obj_write(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select case when p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}/' then
    public.chat_path_ok(p_name,split_part(p_name,'/',2)::uuid)
    and coalesce(public.team_role(split_part(p_name,'/',1)::uuid),'') in ('coach','clubadmin')
    and public.chat_can_post(split_part(p_name,'/',2)::uuid) else false end
$$;
create or replace function public.chat_obj_delete(p_name text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.chat_orphans o where o.path=p_name
    and (coalesce(public.team_role(o.team_id),'') in ('coach','clubadmin') or split_part(p_name,'/',3)=auth.uid()::text))
  -- en egen bild som aldrig skickades (uppladdad men inget meddelande)
  or (split_part(p_name,'/',3)=auth.uid()::text and not exists(select 1 from public.chat_messages where image_path=p_name))
$$;
create or replace function public.chat_orphans_done(p_paths text[]) returns void
language sql security definer set search_path='' as $$
  delete from public.chat_orphans o where o.path=any(p_paths)
    and not exists(select 1 from storage.objects s where s.bucket_id='chat' and s.name=o.path)
$$;

drop policy if exists "chat read" on storage.objects;
drop policy if exists "chat insert" on storage.objects;
drop policy if exists "chat delete" on storage.objects;
create policy "chat read" on storage.objects for select to authenticated using (bucket_id='chat' and public.chat_obj_read(name));
create policy "chat insert" on storage.objects for insert to authenticated with check (bucket_id='chat' and public.chat_obj_write(name));
create policy "chat delete" on storage.objects for delete to authenticated using (bucket_id='chat' and public.chat_obj_delete(name));

-- ---------- realtid: nya/ändrade meddelanden till dem som får läsa chatten ----------
drop policy if exists "chat realtime" on public.chat_messages;
create policy "chat realtime" on public.chat_messages for select to authenticated using (public.chat_can_read(conv_id));
grant select on public.chat_messages to authenticated;
do $$ begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='chat_messages') then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end $$;

-- ---------- när någon lämnar laget / raderar kontot ----------
create or replace function public.memberships_gone() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from public.relative_links where team_id=old.team_id and (relative_id=old.user_id or player_id=old.user_id);
  if old.role='player' then
    delete from public.memberships m where m.team_id=old.team_id and m.role='relative' and m.status='active'
      and not exists(select 1 from public.relative_links l where l.team_id=m.team_id and l.relative_id=m.user_id);
  end if;
  -- lämnar lagets grupper och privata chattar; det hen skrivit finns kvar
  delete from public.chat_members cm using public.chat_convs c where c.id=cm.conv_id and c.team_id=old.team_id and cm.user_id=old.user_id;
  return old;
end $$;

-- raderat konto: dess privata chattar raderas
create or replace function public.profiles_gone() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from public.chat_convs c where c.kind='dm' and exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=old.id);
  return old;
end $$;
drop trigger if exists profiles_gone on public.profiles;
create trigger profiles_gone before delete on public.profiles for each row execute function public.profiles_gone();

-- ---------- lagets data: anhöriga, anmälningar och chattmärke ----------
create or replace function public.team_playbook(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team);
begin
  if r is null then
    if not public.team_rel(p_team) then raise exception 'no_access'; end if;
    return jsonb_build_object('role','relative','team',public.team_json(p_team),'glossary','','pending',0,'vnew',0,'tnew',0,'tactics','[]'::jsonb,
      'cnew',public.chat_unread(p_team),'youth',(select youth from public.teams where id=p_team),
      'kids',coalesce((select jsonb_agg(k.first_name order by k.first_name) from public.relative_links l join public.profiles k on k.id=l.player_id where l.team_id=p_team and l.relative_id=auth.uid()),'[]'));
  end if;
  return jsonb_build_object('role',r,'team',public.team_json(p_team),
    'glossary', case when r in ('coach','clubadmin') then (select c.glossary from public.clubs c join public.teams t on t.club_id=c.id where t.id=p_team) else '' end,
    'pending', case when r in ('coach','clubadmin') then (select count(*) from public.memberships where team_id=p_team and status='pending') else 0 end,
    'reports', case when r in ('coach','clubadmin') then (select count(distinct msg_id) from public.chat_reports where team_id=p_team and handled_at is null) else 0 end,
    'youth',(select youth from public.teams where id=p_team),
    'vnew', public.videos_unseen(p_team),
    'tnew', public.tr_unseen(p_team),
    'cnew', public.chat_unread(p_team),
    'tactics', public.team_tactics(p_team));
end $$;

create or replace function public.team_admin(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r text := public.team_role(p_team); t public.teams;
begin
  if r not in ('coach','clubadmin') or r is null then raise exception 'no_access'; end if;
  select * into t from public.teams where id=p_team;
  return jsonb_build_object('role',r,'team',public.team_json(p_team),
    'player_token',t.player_token,
    'relative_token',t.relative_token,
    'coach_token', case when r='clubadmin' and t.coach_token_expires>now() then t.coach_token end,
    'coach_token_expires', case when r='clubadmin' and t.coach_token_expires>now() then t.coach_token_expires end,
    'youth',t.youth,
    'code_name',coalesce(t.code_name, case when t.youth then public.team_default_code_name(p_team) end),
    'team_code',t.team_code,
    'reports',public.chat_reports_json(p_team),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id',m.user_id,'first_name',p.first_name,'last_name',p.last_name,
        'avatar_path',p.avatar_path,'role',m.role,'status',m.status,'number',m.number,'position',m.position,'created_at',m.created_at,
        'kids',case when m.role='relative' then coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'first_name',k.first_name,'last_name',k.last_name) order by k.first_name)
            from public.relative_links l join public.profiles k on k.id=l.player_id where l.team_id=p_team and l.relative_id=m.user_id),'[]') end)
        order by m.status desc, m.role, m.number nulls last, p.first_name)
      from public.memberships m join public.profiles p on p.id=m.user_id where m.team_id=p_team),'[]'));
end $$;

-- interna hjälpfunktioner får inte anropas direkt (de körs bara inifrån andra security definer-funktioner)
revoke execute on function public.chat_role_of(uuid,uuid), public.chat_has_rel(uuid), public.chat_card_json(uuid,jsonb), public.chat_person_json(uuid,uuid),
  public.chat_gc(), public.chat_sys(uuid,text), public.chat_names(uuid[]), public.chat_reports_json(uuid), public.chat_path_ok(text,uuid),
  public.chat_msg_gone(), public.profiles_gone(), public.memberships_gone()
  from public, anon, authenticated;
revoke execute on function public.chat_list(uuid), public.chat_unread(uuid), public.chat_messages_list(uuid,bigint,bigint), public.chat_read(uuid),
  public.chat_send(uuid,text,bigint,uuid[],jsonb,text,integer,integer), public.chat_edit(bigint,text), public.chat_delete(bigint), public.chat_react(bigint,text,boolean),
  public.chat_report(bigint), public.chat_report_handle(bigint,boolean), public.chat_dm_open(uuid,uuid), public.chat_group_create(uuid,text,uuid[]),
  public.chat_group_update(uuid,text,uuid[],uuid[]), public.chat_group_close(uuid), public.chat_orphans_done(text[])
  from public, anon;
