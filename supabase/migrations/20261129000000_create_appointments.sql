create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  service_type text not null check (service_type in ('nurse', 'doctor', 'test')),
  full_name text not null check (char_length(full_name) between 2 and 120),
  phone text not null check (char_length(phone) between 9 and 20),
  address text not null check (char_length(address) between 5 and 500),
  appointment_date date not null check (appointment_date >= current_date),
  appointment_time time not null,
  notes text check (notes is null or char_length(notes) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.appointments enable row level security;

-- The public booking form only needs INSERT access. RLS still validates each row.
grant insert on public.appointments to anon, authenticated;

-- Public clients may submit booking requests, but cannot read customer records.
create policy "Anyone can request an appointment"
  on public.appointments for insert to anon, authenticated
  with check (
    service_type in ('nurse', 'doctor', 'test')
    and char_length(full_name) between 2 and 120
    and char_length(phone) between 9 and 20
    and char_length(address) between 5 and 500
    and appointment_date >= current_date
    and (notes is null or char_length(notes) <= 1000)
  );
