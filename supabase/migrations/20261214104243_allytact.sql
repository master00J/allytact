-- Browser clients only use Supabase Auth. The Vercel API alone reads game state.
create table public.alliances (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete restrict,
  accounts uuid[] not null,
  world text not null,
  name text not null,
  tag text not null,
  state jsonb not null,
  revision bigint not null default 0,
  invite_code text not null unique,
  created_at timestamptz not null default now(),
  trial_until timestamptz not null default (now() + interval '14 days'),
  stripe_customer text unique,
  stripe_subscription text unique,
  stripe_state text,
  paid_until timestamptz,
  cancel_at_end boolean not null default false,
  billing_rev bigint not null default 0,
  constraint owner_in_team check (owner_id = any(accounts)),
  constraint valid_state check (jsonb_typeof(state->'docs') = 'object')
);
create index alliances_accounts on public.alliances using gin (accounts);

-- Only public map.sql information, compressed and reused per world and time zone.
create table public.day_maps (
  source text primary key,
  fetched_at bigint not null,
  snapshot text not null
);

alter table public.alliances enable row level security;
alter table public.day_maps enable row level security;
revoke all on public.alliances, public.day_maps from public, anon, authenticated;
grant select,insert,update,delete on public.alliances, public.day_maps to service_role;
