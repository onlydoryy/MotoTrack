-- Fuel log: one row per fill-up. Everyone who shares a vehicle can read and edit its fuel log.
-- Rows are read and written directly (through row-level security), separately from the garage save.

create table if not exists public.fuel_entries (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null default current_date,
  -- Odometer reading at the pump, in km.
  mileage integer not null check (mileage >= 0),
  litres numeric(8, 2) not null check (litres > 0 and litres <= 2000),
  -- Total paid, in euro.
  cost numeric(10, 2) not null default 0 check (cost >= 0),
  -- True when the tank was filled to the brim; economy is measured between full fills.
  full_tank boolean not null default true,
  station text not null default '' check (char_length(station) <= 120),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists fuel_entries_vehicle_date_idx on public.fuel_entries (vehicle_id, date desc, mileage desc);

alter table public.fuel_entries enable row level security;
grant select, insert, update, delete on public.fuel_entries to authenticated;

drop policy if exists "Members manage fuel log" on public.fuel_entries;
create policy "Members manage fuel log" on public.fuel_entries for all to authenticated
  using (mototrack_private.is_vehicle_member(vehicle_id))
  with check (mototrack_private.is_vehicle_member(vehicle_id));
