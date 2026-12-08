-- e-Playbook konton fas 1: tabeller + migrering av Kviberg (applicerad 2026-12-08 som "accounts_clubs_teams").
create table public.profiles(
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null default '' check (length(first_name)<=60),
  last_name text not null default '' check (length(last_name)<=60),
  avatar_path text check (length(avatar_path)<=200),
  created_at timestamptz not null default now());
create table public.clubs(
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 80),
  color text not null default '#c8102e' check (color ~ '^#[0-9a-fA-F]{6}$'),
  logo_url text,
  glossary text not null default '' check (length(glossary)<=100000),
  ai_quota int not null default 200 check (ai_quota>=0),
  created_at timestamptz not null default now());
create table public.teams(
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  player_token text not null unique default encode(extensions.gen_random_bytes(12),'hex'),
  coach_token text unique,
  coach_token_expires timestamptz,
  team_code text unique,
  created_at timestamptz not null default now());
create index on public.teams(club_id);
create table public.memberships(
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('player','coach')),
  status text not null default 'pending' check (status in ('pending','active')),
  number smallint check (number between 0 and 999),
  position text check (position in ('LW','LB','CB','RB','RW','LP','GK')),
  created_at timestamptz not null default now(),
  primary key(team_id,user_id));
create index on public.memberships(user_id);
create table public.club_admins(
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key(club_id,user_id));
create index on public.club_admins(user_id);
create table public.platform_admins(user_id uuid primary key references public.profiles(id) on delete cascade);
create table public.pending_grants(
  id bigserial primary key,
  email text not null,
  role text not null check (role in ('platform_admin','club_admin','coach','player')),
  club_id uuid references public.clubs(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade);
create index on public.pending_grants(lower(email));
create table public.ai_usage(
  club_id uuid not null references public.clubs(id) on delete cascade,
  month date not null, n int not null default 0, primary key(club_id,month));
create table public.code_attempts(ip text not null, at timestamptz not null default now());
create index on public.code_attempts(ip, at);

alter table public.profiles enable row level security;
alter table public.clubs enable row level security;
alter table public.teams enable row level security;
alter table public.memberships enable row level security;
alter table public.club_admins enable row level security;
alter table public.platform_admins enable row level security;
alter table public.pending_grants enable row level security;
alter table public.ai_usage enable row level security;
alter table public.code_attempts enable row level security;

-- Migrering: Kvibergs HK -> A-herrar. Gamla spelar-PIN:en blir lagkod. Johan får roller när kontot bekräftas.
with c as (insert into public.clubs(name,color,logo_url,glossary)
  select 'Kvibergs HK','#c8102e','logos/kviberg.png',coalesce(glossary,'') from public.settings where id=1 returning id),
t as (insert into public.teams(club_id,name,team_code) select id,'A-herrar','0000' from c returning id, club_id)
insert into public.pending_grants(email,role,club_id,team_id)
select 'johan.nihleen@gmail.com','platform_admin',null::uuid,null::uuid
union all select 'johan.nihleen@gmail.com','club_admin',t.club_id,null::uuid from t
union all select 'johan.nihleen@gmail.com','coach',t.club_id,t.id from t;

alter table public.tactics add column team_id uuid references public.teams(id) on delete cascade;
update public.tactics set team_id=(select id from public.teams where name='A-herrar');
alter table public.tactics alter column team_id set not null;
alter table public.tactics drop constraint tactics_pkey;
alter table public.tactics add primary key (team_id,id);
