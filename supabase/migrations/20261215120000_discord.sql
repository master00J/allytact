-- One Allytact bot serves every alliance. Each alliance links at most one Discord server,
-- and a Discord server belongs to at most one alliance. Only the API and the bot read this table.
create table public.discord_guilds (
  guild_id text primary key check (guild_id ~ '^[1-9][0-9]{15,19}$'),
  alliance_id uuid not null unique references public.alliances(id) on delete cascade,
  linked_at timestamptz not null default now(),
  -- Written by the bot: last sign of life, channels and roles it can use, delivery status and sent messages.
  seen_at timestamptz,
  inventory jsonb not null default '{}',
  status jsonb not null default '{}',
  receipts jsonb not null default '{}'
);

alter table public.discord_guilds enable row level security;
revoke all on public.discord_guilds from public, anon, authenticated;
grant select,insert,update,delete on public.discord_guilds to service_role;
