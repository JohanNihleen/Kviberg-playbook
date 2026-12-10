-- Mejl till spelaren när en tränare/klubbadmin släppt in hen i laget (en gång per medlemskap).
-- member_welcome_begin körs med tränarens JWT (behörighet + markering), member_welcome_data/reset bara med service role.
alter table public.memberships add column if not exists welcomed_at timestamptz;

create or replace function public.member_welcome_begin(p_team uuid, p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  if coalesce(public.team_role(p_team),'') not in ('coach','clubadmin') then raise exception 'no_access'; end if;
  if p_user=auth.uid() then raise exception 'self'; end if;
  update public.memberships set welcomed_at=now()
   where team_id=p_team and user_id=p_user and status='active' and welcomed_at is null;
  if not found then raise exception 'already_sent'; end if;
end $$;

create or replace function public.member_welcome_data(p_team uuid, p_user uuid, p_sender uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('email',u.email,'first_name',p.first_name,'role',m.role,'team',t.name,'club',c.name,
    'sender',(select trim(first_name||' '||last_name) from public.profiles where id=p_sender))
  from public.memberships m join public.teams t on t.id=m.team_id join public.clubs c on c.id=t.club_id
  join auth.users u on u.id=m.user_id left join public.profiles p on p.id=m.user_id
  where m.team_id=p_team and m.user_id=p_user and m.status='active' and u.email is not null
$$;

create or replace function public.member_welcome_reset(p_team uuid, p_user uuid) returns void
language sql security definer set search_path='' as $$
  update public.memberships set welcomed_at=null where team_id=p_team and user_id=p_user
$$;

revoke execute on function public.member_welcome_begin(uuid,uuid) from public, anon;
grant execute on function public.member_welcome_begin(uuid,uuid) to authenticated;
revoke execute on function public.member_welcome_data(uuid,uuid,uuid), public.member_welcome_reset(uuid,uuid) from public, anon, authenticated;
grant execute on function public.member_welcome_data(uuid,uuid,uuid), public.member_welcome_reset(uuid,uuid) to service_role;

-- befintliga aktiva medlemmar räknas som redan välkomnade (inget mejl i efterhand)
update public.memberships set welcomed_at=coalesce(welcomed_at,created_at) where status='active';
