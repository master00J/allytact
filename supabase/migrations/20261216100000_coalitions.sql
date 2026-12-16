-- Coalities: allianties op dezelfde spelwereld die een gedeelde ruimte gebruiken voor chat,
-- gedeelde verdedigingsoproepen en gezamenlijke operaties. Elke alliantie houdt haar eigen
-- werkruimte in public.alliances. Alleen de API leest en schrijft deze tabel.
create table public.coalitions (
  id uuid primary key default gen_random_uuid(),
  world text not null,
  alliances uuid[] not null check (cardinality(alliances) between 1 and 8),
  state jsonb not null,
  -- Versies van gedeelde onderdelen per alliantie, zodat een synchronisatie de rest niet hoeft te lezen.
  refs jsonb not null default '{}',
  revision bigint not null default 0,
  -- Eenmalige uitnodiging van de hoofdalliantie, 24 uur geldig.
  invite_code text unique check (invite_code ~ '^[A-F0-9]{24}$'),
  invite_until timestamptz,
  created_at timestamptz not null default now(),
  constraint valid_coalition check (jsonb_typeof(state->'docs') = 'object' and jsonb_typeof(state->'members') = 'object')
);
create index coalitions_alliances on public.coalitions using gin (alliances);

alter table public.coalitions enable row level security;
revoke all on public.coalitions from public, anon, authenticated;
grant select,insert,update,delete on public.coalitions to service_role;

-- Verdwijnt een alliantie, dan verlaat ze ook haar coalities. Een lege coalitie verdwijnt.
create function public.leave_coalitions() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.coalitions where alliances = array[old.id];
  update public.coalitions
    set alliances = array_remove(alliances, old.id),
        state = jsonb_set(state, '{members}', (state->'members') - old.id::text),
        revision = revision + 1
    where alliances @> array[old.id];
  return old;
end $$;
revoke all on function public.leave_coalitions() from public, anon, authenticated;
create trigger alliances_leave_coalitions after delete on public.alliances
  for each row execute function public.leave_coalitions();
