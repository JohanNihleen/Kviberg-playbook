-- guidad visning första gången man loggar in: sparas på profilen så den inte visas igen på nya enheter
alter table public.profiles add column if not exists tour_at timestamptz;

create or replace function public.tour_get() returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce((select tour_at is not null from public.profiles where id=auth.uid()), true)
$$;

create or replace function public.tour_set(p_done boolean default true) returns void
language sql security definer set search_path='' as $$
  update public.profiles set tour_at=case when p_done then coalesce(tour_at,now()) else null end where id=auth.uid()
$$;

revoke execute on function public.tour_get(), public.tour_set(boolean) from public, anon;
grant execute on function public.tour_get(), public.tour_set(boolean) to authenticated;
