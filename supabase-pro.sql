-- NEXORA PRO: run after the original leads/projects/activity tables exist.
alter table public.leads
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists email text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.projects
  add column if not exists client_user_id uuid references auth.users(id) on delete set null,
  add column if not exists progress integer not null default 0 check (progress between 0 and 100),
  add column if not exists current_stage text not null default 'Обсуждение',
  add column if not exists updated_at timestamptz not null default now();

create index if not exists leads_created_at_idx on public.leads(created_at desc);
create index if not exists projects_client_user_id_idx on public.projects(client_user_id);

-- Public users may create a lead only through the Netlify Function (service role).
-- No anonymous table access. A signed-in client can read only projects assigned to them.
drop policy if exists "client reads own projects" on public.projects;
create policy "client reads own projects"
on public.projects for select to authenticated
using (client_user_id = auth.uid());

-- Client-visible project notes only: use a separate table to avoid exposing internal activity.
create table if not exists public.client_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  client_user_id uuid not null references auth.users(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);
alter table public.client_updates enable row level security;
drop policy if exists "clients read own updates" on public.client_updates;
create policy "clients read own updates"
on public.client_updates for select to authenticated
using (client_user_id = auth.uid());

-- Do not create public INSERT/UPDATE/DELETE policies. Admin writes go through the server.
