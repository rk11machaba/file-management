-- WorkDocs File Management System initial schema
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  status text not null default 'invited' check (status in ('invited', 'active', 'suspended')),
  invited_at timestamptz,
  activated_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  department text,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists status text not null default 'invited';
alter table public.profiles add column if not exists invited_at timestamptz;
alter table public.profiles add column if not exists activated_at timestamptz;
alter table public.profiles add column if not exists created_by uuid references public.profiles(id) on delete set null;
alter table public.profiles add column if not exists department text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_status_check'
  ) then
    alter table public.profiles
    add constraint profiles_status_check check (status in ('invited', 'active', 'suspended'));
  end if;
end $$;

create table if not exists public.uploads (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  category text,
  tags text[],
  original_filename text not null,
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null,
  checksum_sha256 text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.upload_locations (
  upload_id uuid primary key references public.uploads(id) on delete cascade,
  location_source text not null check (location_source in ('gps', 'ip', 'unknown')),
  confidence text not null check (confidence in ('high', 'medium', 'low')),
  lat double precision,
  lng double precision,
  accuracy_meters double precision,
  address_line text,
  suburb text,
  city text,
  region text,
  country text,
  postal_code text,
  ip_address text,
  isp text,
  ip_city text,
  ip_region text,
  ip_country text,
  captured_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigserial primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  upload_id uuid references public.uploads(id) on delete set null,
  ip_address text,
  created_at timestamptz not null default now(),
  details jsonb
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.uploads enable row level security;
alter table public.upload_locations enable row level security;
alter table public.audit_logs enable row level security;

create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = uid and p.role = 'admin'
  );
$$;

-- profiles
create policy "profiles_select_own"
on public.profiles
for select
using (auth.uid() = id);

create policy "profiles_update_own"
on public.profiles
for update
using (auth.uid() = id)
with check (
  auth.uid() = id
  and role = (select p.role from public.profiles p where p.id = auth.uid())
  and status = (select p.status from public.profiles p where p.id = auth.uid())
  and invited_at = (select p.invited_at from public.profiles p where p.id = auth.uid())
  and activated_at = (select p.activated_at from public.profiles p where p.id = auth.uid())
  and created_by = (select p.created_by from public.profiles p where p.id = auth.uid())
  and email = (select p.email from public.profiles p where p.id = auth.uid())
);

create policy "profiles_select_admin"
on public.profiles
for select
using (public.is_admin(auth.uid()));

-- uploads
create policy "uploads_insert_own"
on public.uploads
for insert
with check (auth.uid() = uploader_id);

create policy "uploads_select_own"
on public.uploads
for select
using (auth.uid() = uploader_id);

create policy "uploads_select_admin"
on public.uploads
for select
using (public.is_admin(auth.uid()));

-- upload_locations
create policy "upload_locations_insert_own"
on public.upload_locations
for insert
with check (
  exists (
    select 1
    from public.uploads u
    where u.id = upload_id and u.uploader_id = auth.uid()
  )
);

create policy "upload_locations_select_own"
on public.upload_locations
for select
using (
  exists (
    select 1
    from public.uploads u
    where u.id = upload_id and u.uploader_id = auth.uid()
  )
);

create policy "upload_locations_select_admin"
on public.upload_locations
for select
using (public.is_admin(auth.uid()));

-- audit logs
create policy "audit_logs_insert_actor"
on public.audit_logs
for insert
to authenticated
with check (actor_id = auth.uid());

create policy "audit_logs_select_admin"
on public.audit_logs
for select
using (public.is_admin(auth.uid()));

-- Storage bucket + policies
insert into storage.buckets (id, name, public)
values ('workdocs', 'workdocs', false)
on conflict (id) do nothing;

create policy "workdocs_upload_own_folder"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'workdocs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "workdocs_read_own_folder"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'workdocs'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "workdocs_read_admin"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'workdocs'
  and public.is_admin(auth.uid())
);

-- seed snippet (run manually with a known user id)
-- update public.profiles set role = 'admin' where email = 'admin@example.com';
