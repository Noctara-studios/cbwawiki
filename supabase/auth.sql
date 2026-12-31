create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  role text not null check (role in ('reader', 'admin')),
  password_hash text not null,
  session_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.app_users to anon, authenticated, service_role;

insert into public.app_users (username, role, password_hash)
values
  ('reader', 'reader', '$2b$12$aXWqthkCJMUdeTsN1BeYZeEJRTUbRrQTHNIlG/s4e3n3o/dOKvCgC'),
  ('admin', 'admin', '$2b$12$TI17aZJWWT4pUzevtXS6zO3b/YA4bCFVucVyiH1/w37FHs8Hnt0NS')
on conflict (username) do nothing;

notify pgrst, 'reload schema';
