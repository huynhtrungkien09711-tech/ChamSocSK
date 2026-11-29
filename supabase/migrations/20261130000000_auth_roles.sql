-- Authentication profiles and role-based appointment access.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer', 'staff', 'manager')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant update (role) on public.profiles to authenticated;

create or replace function public.current_app_role()
returns text language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = (select auth.uid()) $$;

create or replace function public.create_customer_profile()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), coalesce(new.raw_user_meta_data ->> 'phone', ''), 'customer');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function public.create_customer_profile();

-- Only a manager can change role values, including their own.
create or replace function public.prevent_profile_role_escalation()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.role is distinct from old.role
     and (select auth.uid()) is not null
     and public.current_app_role() <> 'manager' then
    raise exception 'Only a manager can change account roles';
  end if;
  return new;
end;
$$;
drop trigger if exists protect_profile_role on public.profiles;
create trigger protect_profile_role before update on public.profiles
for each row execute function public.prevent_profile_role_escalation();

drop policy if exists "Users can view own profile; managers can view all" on public.profiles;
drop policy if exists "Users can edit own contact info; managers can edit profiles" on public.profiles;
drop policy if exists "Managers can remove profiles" on public.profiles;
create policy "Users can view own profile; managers can view all"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.current_app_role()) = 'manager');
create policy "Users can edit own contact info; managers can edit profiles"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.current_app_role()) = 'manager')
  with check (id = (select auth.uid()) or (select public.current_app_role()) = 'manager');
create policy "Managers can remove profiles"
  on public.profiles for delete to authenticated
  using ((select public.current_app_role()) = 'manager');

alter table public.appointments add column if not exists user_id uuid references auth.users(id) on delete set null;
drop policy if exists "Anyone can request an appointment" on public.appointments;
drop policy if exists "Customers view own appointments; staff view all" on public.appointments;
drop policy if exists "Staff confirm appointments" on public.appointments;
drop policy if exists "Managers manage appointments" on public.appointments;

grant select on public.appointments to authenticated;
grant update (status) on public.appointments to authenticated;
grant update on public.appointments to authenticated;
grant delete on public.appointments to authenticated;
grant insert on public.appointments to anon, authenticated;

create policy "Customers and guests can request appointments"
  on public.appointments for insert to anon, authenticated
  with check (
    service_type in ('nurse', 'doctor', 'test')
    and char_length(full_name) between 2 and 120
    and char_length(phone) between 9 and 20
    and char_length(address) between 5 and 500
    and appointment_date >= current_date
    and (notes is null or char_length(notes) <= 1000)
    and (user_id is null or user_id = (select auth.uid()))
  );

create policy "Customers view own appointments; staff view all"
  on public.appointments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.current_app_role()) in ('staff', 'manager'));
create policy "Staff can update appointment status"
  on public.appointments for update to authenticated
  using ((select public.current_app_role()) in ('staff', 'manager'))
  with check ((select public.current_app_role()) in ('staff', 'manager'));
create policy "Managers can delete appointments"
  on public.appointments for delete to authenticated
  using ((select public.current_app_role()) = 'manager');

create or replace function public.restrict_staff_appointment_updates()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if public.current_app_role() = 'staff' and (
    new.user_id is distinct from old.user_id or new.service_type is distinct from old.service_type
    or new.full_name is distinct from old.full_name or new.phone is distinct from old.phone
    or new.address is distinct from old.address or new.appointment_date is distinct from old.appointment_date
    or new.appointment_time is distinct from old.appointment_time or new.notes is distinct from old.notes
  ) then
    raise exception 'Staff may only update appointment status';
  end if;
  return new;
end;
$$;
drop trigger if exists restrict_staff_appointment_updates on public.appointments;
create trigger restrict_staff_appointment_updates before update on public.appointments
for each row execute function public.restrict_staff_appointment_updates();

-- Promote the first manager manually from the SQL Editor after creating the account:
-- update public.profiles set role = 'manager' where id = (select id from auth.users where email = 'you@example.com');
