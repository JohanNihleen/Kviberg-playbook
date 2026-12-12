-- 30: Pushnotiser (Web Push) till mobil/dator.
-- push_subs: en rad per enhet (webbläsarens push-prenumeration). push_prefs: vad man vill ha push om.
-- push_vapid: appens VAPID-nyckelpar, skapas av edge-funktionen "push" första gången och lämnar aldrig servern.
-- push_prepare (bara service role) kontrollerar att den som ber om ett utskick verkligen gjorde saken
-- (skrev meddelandet, publicerade passet, laddade upp videon, skrev kommentaren), att det inte redan skickats,
-- och returnerar mottagare + text. Edge-funktionen hämtar sedan enheterna och skickar.

create table if not exists public.push_subs(
  endpoint text primary key check (length(endpoint)<=1000),
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null check (length(p256dh)<=200),
  auth text not null check (length(auth)<=100),
  ua text not null default '' check (length(ua)<=300),
  created_at timestamptz not null default now(),
  last_ok timestamptz);
create index if not exists push_subs_user on public.push_subs(user_id);
create table if not exists public.push_prefs(
  user_id uuid primary key references auth.users(id) on delete cascade,
  chat boolean not null default true,
  pass boolean not null default true,
  media boolean not null default true,
  tag boolean not null default true);
create table if not exists public.push_log(
  kind text not null, ref text not null, team_id uuid, at timestamptz not null default now(),
  primary key(kind,ref));
create index if not exists push_log_team on public.push_log(team_id,kind,at);
create table if not exists public.push_vapid(
  id int primary key default 1 check (id=1), public_key text not null, private_key text not null, created_at timestamptz not null default now());
alter table public.push_subs enable row level security;
alter table public.push_prefs enable row level security;
alter table public.push_log enable row level security;
alter table public.push_vapid enable row level security;
revoke all on public.push_vapid from anon, authenticated;

-- ---------- för appen ----------
create or replace function public.push_sub_save(p_endpoint text, p_p256dh text, p_auth text, p_ua text default '') returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_endpoint !~ '^https://' then raise exception 'bad_endpoint'; end if;
  insert into public.push_subs(endpoint,user_id,p256dh,auth,ua) values(p_endpoint,auth.uid(),p_p256dh,p_auth,left(coalesce(p_ua,''),300))
    on conflict (endpoint) do update set user_id=excluded.user_id,p256dh=excluded.p256dh,auth=excluded.auth,ua=excluded.ua,created_at=now();
  -- högst 10 enheter per person
  delete from public.push_subs where user_id=auth.uid() and endpoint in
    (select endpoint from public.push_subs where user_id=auth.uid() order by created_at desc offset 10);
end $$;
create or replace function public.push_sub_del(p_endpoint text) returns void
language sql security definer set search_path='' as $$
  delete from public.push_subs where endpoint=p_endpoint and user_id=auth.uid()
$$;
create or replace function public.push_prefs_get() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('chat',coalesce(p.chat,true),'pass',coalesce(p.pass,true),'media',coalesce(p.media,true),'tag',coalesce(p.tag,true),
    'devices',(select count(*) from public.push_subs s where s.user_id=auth.uid()))
  from (select 1) d left join public.push_prefs p on p.user_id=auth.uid()
$$;
create or replace function public.push_prefs_set(p jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.push_prefs(user_id,chat,pass,media,tag)
    values(auth.uid(),coalesce((p->>'chat')::boolean,true),coalesce((p->>'pass')::boolean,true),coalesce((p->>'media')::boolean,true),coalesce((p->>'tag')::boolean,true))
    on conflict (user_id) do update set chat=excluded.chat,pass=excluded.pass,media=excluded.media,tag=excluded.tag;
end $$;

-- ---------- mottagare (service role) ----------
-- filtrerar bort avsändaren, de som stängt av typen och de som saknar enhet
create or replace function public.push_users(p_users uuid[], p_pref text, p_not uuid) returns uuid[]
language sql stable security definer set search_path='' as $$
  select coalesce(array_agg(distinct u),'{}') from unnest(p_users) u
  where u is distinct from p_not
    and exists(select 1 from public.push_subs s where s.user_id=u)
    and coalesce((select case p_pref when 'chat' then p.chat when 'pass' then p.pass when 'media' then p.media else p.tag end
                  from public.push_prefs p where p.user_id=u),true)
$$;

create or replace function public.push_prepare(p_user uuid, p_kind text, p_ref text) returns jsonb
language plpgsql security definer set search_path='' as $$
#variable_conflict use_variable
declare m public.chat_messages; c public.chat_convs; t public.teams; s public.sessions; v public.videos;
  who text; whof text; us uuid[]; res jsonb := '[]'; vsrc text; cid bigint; body text; tid uuid; own uuid; item text; k text; tit text;
begin
  if p_kind='chat' then
    select * into m from public.chat_messages where id=p_ref::bigint;
    if not found or m.user_id is distinct from p_user or m.sys or m.created_at<now()-interval '5 minutes' then return res; end if;
    insert into public.push_log(kind,ref) values('chat',p_ref) on conflict do nothing;
    if not found then return res; end if;
    select * into c from public.chat_convs where id=m.conv_id; select * into t from public.teams where id=c.team_id;
    select p.first_name, trim(p.first_name||' '||p.last_name) into whof, who from public.profiles p where p.id=p_user;
    if c.kind='team' then
      select array_agg(user_id) into us from public.memberships where team_id=c.team_id and status='active'
        and (role='coach' or (role='player' and (not t.youth or public.chat_has_coach(c.team_id))));
    elsif c.kind='rel' then
      select array_agg(x) into us from (select user_id x from public.memberships where team_id=c.team_id and status='active' and role='coach'
        union select relative_id from public.relative_links where team_id=c.team_id) q;
    else select array_agg(user_id) into us from public.chat_members where conv_id=c.id; end if;
    us := public.push_users(us,'chat',p_user);
    body := case when coalesce(m.body,'')<>'' then left(m.body,180) when m.image_path is not null then '📷 Bild' else 'Delade något' end;
    -- alla i chatten får push; den som nämns med @ får rubriken "X nämnde dig"
    tit := case c.kind when 'team' then 'Lagchatt' when 'rel' then 'Anhörigchatt' when 'group' then coalesce(nullif(c.name,''),'Grupp') else 'Privat chatt' end;
    return jsonb_build_array(
      jsonb_build_object('users',to_jsonb(array(select x from unnest(us) x where x = any(coalesce(m.mentions,'{}'::uuid[])))),'team',t.id,
        'title',coalesce(who,'Någon')||' nämnde dig · '||tit,'body',body,'url','#c-'||c.id,'tag','c-'||c.id),
      jsonb_build_object('users',to_jsonb(array(select x from unnest(us) x where not (x = any(coalesce(m.mentions,'{}'::uuid[]))))),'team',t.id,
        'title',case c.kind when 'dm' then coalesce(who,'Privat chatt') else tit||' · '||t.name end,
        'body',case when c.kind='dm' then body else coalesce(whof,'')||': '||body end,'url','#c-'||c.id,'tag','c-'||c.id));

  elsif p_kind='pass' then
    select * into s from public.sessions where id=p_ref::uuid;
    if not found or not s.published or s.template or s.team_id is null
       or not exists(select 1 from public.memberships where team_id=s.team_id and user_id=p_user and status='active' and role='coach')
          and not exists(select 1 from public.club_admins a where a.club_id=s.club_id and a.user_id=p_user) then return res; end if;
    insert into public.push_log(kind,ref,team_id) values('pass',p_ref,s.team_id) on conflict do nothing;
    if not found then return res; end if;
    select * into t from public.teams where id=s.team_id;
    select array_agg(user_id) into us from public.memberships where team_id=s.team_id and status='active' and role in ('coach','player');
    us := public.push_users(us,'pass',p_user);
    return jsonb_build_array(jsonb_build_object('users',to_jsonb(us),'team',t.id,'title','Nytt pass · '||t.name,
      'body',coalesce(nullif(s.title,''),'Träningspass')||coalesce(' – '||to_char(s.day,'DD/MM'),'')||coalesce(' '||to_char(s.start_time,'HH24:MI'),'')||case when s.place<>'' then ', '||s.place else '' end,
      'url','#p-'||s.id,'tag','p-'||s.id));

  elsif p_kind='media' then
    select * into v from public.videos where id=p_ref::uuid;
    if not found or v.created_by is distinct from p_user or v.created_at<now()-interval '1 day' then return res; end if;
    -- ett utskick per lag och kvart, så att 30 bilder i rad inte blir 30 notiser
    if exists(select 1 from public.push_log where kind='media' and team_id=v.team_id and at>now()-interval '15 minutes') then return res; end if;
    insert into public.push_log(kind,ref,team_id) values('media',p_ref,v.team_id) on conflict do nothing;
    if not found then return res; end if;
    select * into t from public.teams where id=v.team_id;
    select trim(p.first_name||' '||p.last_name) into who from public.profiles p where p.id=p_user;
    select array_agg(user_id) into us from public.memberships where team_id=v.team_id and status='active' and role in ('coach','player');
    us := public.push_users(us,'media',p_user);
    return jsonb_build_array(jsonb_build_object('users',to_jsonb(us),'team',t.id,'title','Nytt i Media · '||t.name,
      'body',coalesce(who,'Någon')||' lade upp '||case when v.media='image' then 'en bild' else 'en video' end||coalesce(': '||nullif(v.title,''),''),
      'url','#feed-v-'||v.id,'tag','media-'||t.id));

  elsif p_kind='comment' then
    vsrc := split_part(p_ref,':',1); cid := nullif(split_part(p_ref,':',2),'')::bigint;
    if vsrc='v' then
      select vc.body, vc.team_id, 'v', vc.video_id::text, vx.created_by, vx.title into body, tid, k, item, own, tit
        from public.video_comments vc join public.videos vx on vx.id=vc.video_id
        where vc.id=cid and vc.user_id=p_user and vc.created_at>now()-interval '5 minutes';
    elsif vsrc='f' then
      select fc.body, fc.team_id, fc.kind, fc.item_id into body, tid, k, item
        from public.feed_comments fc where fc.id=cid and fc.user_id=p_user and fc.created_at>now()-interval '5 minutes';
      if k='x' then select e.created_by, e.name into own, tit from public.exercises e where e.id::text=item;
      elsif k='t' then select coalesce(x.data->>'name',x.data->>'title') into tit from public.tactics x where x.team_id=tid and x.id=item; end if;
    else return res; end if;
    if body is null then return res; end if;
    insert into public.push_log(kind,ref,team_id) values('comment',p_ref,tid) on conflict do nothing;
    if not found then return res; end if;
    select * into t from public.teams where id=tid;
    select trim(p.first_name||' '||p.last_name) into who from public.profiles p where p.id=p_user;
    select array_agg(user_id) into us from public.comment_mentions where src=vsrc and comment_id=cid;
    us := public.push_users(us,'tag',p_user);
    if cardinality(us)>0 then
      res := res || jsonb_build_object('users',to_jsonb(us),'team',t.id,'title',coalesce(who,'Någon')||' taggade dig',
        'body',left(body,180),'url','#feedc-'||k||'-'||item,'tag','cm-'||p_ref);
    end if;
    if own is not null and own<>p_user and not (own = any(coalesce(us,'{}'))) then
      us := public.push_users(array[own],'tag',p_user);
      if cardinality(us)>0 then
        res := res || jsonb_build_object('users',to_jsonb(us),'team',t.id,
          'title',coalesce(who,'Någon')||' kommenterade '||case k when 'v' then 'din video' else 'din övning' end,
          'body',coalesce(nullif(tit,'')||': ','')||left(body,160),'url','#feedc-'||k||'-'||item,'tag','co-'||k||'-'||item);
      end if;
    end if;
    return res;

  elsif p_kind='people' then
    select * into v from public.videos where id=p_ref::uuid;
    if not found or v.status<>'ready' then return res; end if;
    with n as (insert into public.push_log(kind,ref,team_id)
        select 'people',p_ref||':'||x.user_id,v.team_id from public.video_people x
        where x.video_id=v.id and x.by_user=p_user and x.created_at>now()-interval '1 day'
        on conflict do nothing returning ref)
      select array_agg(split_part(ref,':',2)::uuid) into us from n;
    us := public.push_users(us,'tag',p_user);
    select * into t from public.teams where id=v.team_id;
    select trim(p.first_name||' '||p.last_name) into who from public.profiles p where p.id=p_user;
    return jsonb_build_array(jsonb_build_object('users',to_jsonb(us),'team',t.id,
      'title',coalesce(who,'Någon')||' taggade dig i '||case when v.media='image' then 'en bild' else 'en video' end,
      'body',coalesce(nullif(v.title,''),t.name),'url','#feed-v-'||v.id,'tag','pp-'||v.id));
  end if;
  return res;
end $$;

revoke all on function public.push_users(uuid[],text,uuid) from public, anon, authenticated;
revoke all on function public.push_prepare(uuid,text,text) from public, anon, authenticated;
grant execute on function public.push_users(uuid[],text,uuid) to service_role;
grant execute on function public.push_prepare(uuid,text,text) to service_role;
revoke all on function public.push_sub_save(text,text,text,text) from public, anon;
revoke all on function public.push_sub_del(text) from public, anon;
revoke all on function public.push_prefs_get() from public, anon;
revoke all on function public.push_prefs_set(jsonb) from public, anon;
grant execute on function public.push_sub_save(text,text,text,text) to authenticated;
grant execute on function public.push_sub_del(text) to authenticated;
grant execute on function public.push_prefs_get() to authenticated;
grant execute on function public.push_prefs_set(jsonb) to authenticated;
