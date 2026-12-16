-- Gruppchatt: deltagare utan notiser (Johan 2026-12-16)
-- Den som skapar eller sköter en grupp kan lägga till personer som får läsa och skriva men inte är medlemmar:
-- de får ingen push, inget olästmärke och inga chattnotiser i Nyheter. Raden i chat_members har quiet=true.
-- Läs- och skrivrätt (chat_can_read/chat_can_post) går fortfarande via chat_members och ändras inte.

alter table public.chat_members add column if not exists quiet boolean not null default false;

-- är jag tyst deltagare i chatten?
create or replace function public.chat_quiet(p_conv uuid, p_user uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.chat_members where conv_id=p_conv and user_id=p_user and quiet)
$$;

-- ---------- översikten ----------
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
        'quiet',public.chat_quiet(c.id,u),
        'can_post',public.chat_can_post(c.id),
        'members',case when c.kind in ('group','dm') then (select jsonb_agg(public.chat_person_json(p_team,cm.user_id)||jsonb_build_object('quiet',cm.quiet) order by cm.added_at) from public.chat_members cm where cm.conv_id=c.id) end,
        'last',(select jsonb_build_object('id',m.id,'body',left(m.body,120),'sys',m.sys,'img',m.image_path is not null,'card',m.card is not null,'deleted',m.deleted_at is not null,
            'at',m.created_at,'by',(select p.first_name from public.profiles p where p.id=m.user_id),'mine',m.user_id=u)
          from public.chat_messages m where m.conv_id=c.id order by m.id desc limit 1),
        'unread',case when c.kind in ('team','rel') or exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=u and not cm.quiet) then
          (select count(*) from public.chat_messages m where m.conv_id=c.id and m.deleted_at is null and m.user_id is distinct from u and not m.sys and not exists(select 1 from public.user_blocks ub where ub.user_id=u and ub.blocked_id=m.user_id)
            and m.created_at>greatest(coalesce((select rd.read_at from public.chat_reads rd where rd.conv_id=c.id and rd.user_id=u),now()-interval '7 days'),now()-interval '14 days')) else 0 end,
        'mention',not public.chat_quiet(c.id,u) and exists(select 1 from public.chat_messages m where m.conv_id=c.id and m.deleted_at is null and u=any(m.mentions)
            and m.created_at>greatest(coalesce((select rd.read_at from public.chat_reads rd where rd.conv_id=c.id and rd.user_id=u),now()-interval '7 days'),now()-interval '14 days'))) x
      from public.chat_convs c where c.team_id=p_team and public.chat_can_read(c.id)) s),'[]'),
    'people',coalesce((select jsonb_agg(public.chat_person_json(p_team,m.user_id) || jsonb_build_object(
        'dm_ok',public.chat_pair_ok(y,r,m.role) and not public.blocked_pair(u,m.user_id),'blocked',exists(select 1 from public.user_blocks ub where ub.user_id=u and ub.blocked_id=m.user_id),'group_ok',public.chat_group_ok(y,r,m.role)) order by p.first_name,p.last_name)
      from public.memberships m join public.profiles p on p.id=m.user_id
      where m.team_id=p_team and m.status='active' and m.user_id<>u),'[]'),
    'orphans',case when r in ('coach','clubadmin') then coalesce((select jsonb_agg(o.path) from (select path from public.chat_orphans where team_id=p_team limit 50) o),'[]') else '[]'::jsonb end);
end $$;

-- antal olästa (märket på fliken Chatt): inte chattar där man är tyst deltagare
create or replace function public.chat_unread(p_team uuid) returns integer
language sql stable security definer set search_path='' as $$
  select coalesce(sum((select count(*) from public.chat_messages m where m.conv_id=c.id and m.deleted_at is null and m.user_id is distinct from auth.uid() and not m.sys
      and m.created_at>greatest(coalesce((select rd.read_at from public.chat_reads rd where rd.conv_id=c.id and rd.user_id=auth.uid()),now()-interval '7 days'),now()-interval '14 days'))),0)::int
  from public.chat_convs c where c.team_id=p_team and public.chat_can_read(c.id)
    and (c.kind in ('team','rel') or exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=auth.uid() and not cm.quiet))
$$;

-- ---------- skapa grupp: medlemmar (p_users) och deltagare utan notiser (p_quiet) ----------
drop function if exists public.chat_group_create(uuid,text,uuid[]);
create or replace function public.chat_group_create(p_team uuid, p_name text, p_users uuid[], p_quiet uuid[] default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare r text := public.chat_myrole(p_team); y boolean; cid uuid; n text := btrim(coalesce(p_name,'')); bad int; ids uuid[]; qs uuid[];
begin
  select youth into y from public.teams where id=p_team;
  if r not in ('coach','player','relative') or (y and r='player') then raise exception 'no_access'; end if;
  if n='' or length(n)>60 then raise exception 'bad_name'; end if;
  select coalesce(array_agg(distinct x),'{}') into ids from unnest(coalesce(p_users,'{}'::uuid[])) x where x<>auth.uid();
  select coalesce(array_agg(distinct x),'{}') into qs from unnest(coalesce(p_quiet,'{}'::uuid[])) x where x<>auth.uid() and not (x=any(ids));
  if cardinality(ids)+cardinality(qs)=0 then raise exception 'bad_body'; end if;
  if cardinality(ids)+cardinality(qs)>60 then raise exception 'too_large'; end if;
  select count(*) into bad from unnest(ids||qs) x where not public.chat_group_ok(y,r,public.chat_role_of(p_team,x));
  if bad>0 then raise exception 'group_rule'; end if;
  if (select count(*) from public.chat_convs where created_by=auth.uid() and kind='group' and created_at>now()-interval '1 hour')>=10 then raise exception 'rate_limited'; end if;
  insert into public.chat_convs(team_id,kind,name,created_by) values (p_team,'group',n,auth.uid()) returning id into cid;
  insert into public.chat_members(conv_id,user_id) select cid,x from unnest(ids||auth.uid()) x on conflict do nothing;
  insert into public.chat_members(conv_id,user_id,quiet) select cid,x,true from unnest(qs) x on conflict do nothing;
  perform public.chat_sys(cid,'skapade gruppen');
  return cid;
end $$;

-- ---------- byt namn, lägg till, ta bort, byt mellan medlem och utan notiser ----------
-- p_add: nya blir medlemmar, tysta deltagare blir medlemmar. p_add_quiet: nya läggs till utan notiser, medlemmar blir utan notiser.
drop function if exists public.chat_group_update(uuid,text,uuid[],uuid[]);
create or replace function public.chat_group_update(p_conv uuid, p_name text default null, p_add uuid[] default null, p_remove uuid[] default null, p_add_quiet uuid[] default null) returns void
language plpgsql security definer set search_path='' as $$
declare c public.chat_convs; r text; y boolean; boss boolean; mod boolean; n text := btrim(coalesce(p_name,'')); bad int; ids uuid[]; rm uuid[]; sw uuid[]; q boolean; arr uuid[];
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
  foreach q in array array[false,true] loop
    arr := case when q then p_add_quiet else p_add end;
    if coalesce(array_length(arr,1),0)>0 then
      if not boss or r not in ('coach','player','relative') then raise exception 'no_access'; end if;
      -- nya personer
      select array_agg(distinct x) into ids from unnest(arr) x where not exists(select 1 from public.chat_members where conv_id=p_conv and user_id=x);
      if coalesce(array_length(ids,1),0)>0 then
        select count(*) into bad from unnest(ids) x where not public.chat_group_ok(y,r,public.chat_role_of(c.team_id,x));
        if bad>0 then raise exception 'group_rule'; end if;
        if (select count(*) from public.chat_members where conv_id=p_conv)+array_length(ids,1)>61 then raise exception 'too_large'; end if;
        insert into public.chat_members(conv_id,user_id,quiet) select p_conv,x,q from unnest(ids) x on conflict do nothing;
        perform public.chat_sys(p_conv,'lade till '||public.chat_names(ids)||case when q then ' utan notiser' else '' end);
      end if;
      -- de som redan är med men byter mellan medlem och utan notiser
      with u as (update public.chat_members set quiet=q where conv_id=p_conv and user_id=any(arr) and quiet<>q
                   and not (ids is not null and user_id=any(ids)) returning user_id)
        select array_agg(user_id) into sw from u;
      if coalesce(array_length(sw,1),0)>0 then
        perform public.chat_sys(p_conv,case when q then 'ändrade så att '||public.chat_names(sw)||' inte får notiser'
          else 'gjorde '||public.chat_names(sw)||' till medlem' end);
      end if;
    end if;
  end loop;
  if coalesce(array_length(p_remove,1),0)>0 then
    if not boss and not (array_length(p_remove,1)=1 and p_remove[1]=auth.uid()) then raise exception 'no_access'; end if;
    select array_agg(user_id) into rm from public.chat_members where conv_id=p_conv and user_id=any(p_remove);
    if coalesce(array_length(rm,1),0)>0 then
      delete from public.chat_members where conv_id=p_conv and user_id=any(rm);
      perform public.chat_sys(p_conv,case when rm=array[auth.uid()] then 'lämnade gruppen' else 'tog bort '||public.chat_names(rm) end);
    end if;
  end if;
end $$;

-- ---------- notiser i Nyheter: inga chattnotiser för tysta deltagare ----------
do $$
declare d text;
begin
  select pg_get_functiondef('public.notif_list(uuid)'::regprocedure) into d;
  if position('and not cm.quiet' in d)=0 then
    d := replace(d,
      'or exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=u))',
      'or exists(select 1 from public.chat_members cm where cm.conv_id=c.id and cm.user_id=u and not cm.quiet))');
    if position('and not cm.quiet' in d)=0 then raise exception 'notif_list: hittade inte medlemsvillkoret'; end if;
    execute d;
  end if;
end $$;

-- ---------- push: bara medlemmar i grupper och privata chattar ----------
do $$
declare d text;
begin
  select pg_get_functiondef('public.push_prepare(uuid,text,text)'::regprocedure) into d;
  if position('where conv_id=c.id and not quiet' in d)=0 then
    d := replace(d,
      'select array_agg(user_id) into us from public.chat_members where conv_id=c.id;',
      'select array_agg(user_id) into us from public.chat_members where conv_id=c.id and not quiet;');
    if position('where conv_id=c.id and not quiet' in d)=0 then raise exception 'push_prepare: hittade inte mottagarlistan'; end if;
    execute d;
  end if;
end $$;

revoke execute on function public.chat_quiet(uuid,uuid) from public, anon, authenticated;
revoke execute on function public.chat_group_create(uuid,text,uuid[],uuid[]), public.chat_group_update(uuid,text,uuid[],uuid[],uuid[]) from public, anon;
grant execute on function public.chat_group_create(uuid,text,uuid[],uuid[]), public.chat_group_update(uuid,text,uuid[],uuid[],uuid[]) to authenticated;
