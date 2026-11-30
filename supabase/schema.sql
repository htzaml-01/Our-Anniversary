-- ============================================================================
-- ANNIVERSARY TIMES (Azzam & Renra) — Supabase Database & Storage Setup
-- Paste and run this script once in Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

-- 1. Table storing magazine editions & full JSON configuration
create table if not exists public.magazine_editions (
  slug text primary key,
  title text not null default 'Azzam & Renra',
  is_active boolean not null default false,
  config jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security with open policies for the passwordless Admin Studio
alter table public.magazine_editions enable row level security;

drop policy if exists "Allow public read editions" on public.magazine_editions;
create policy "Allow public read editions"
  on public.magazine_editions
  for select
  using (true);

drop policy if exists "Allow write editions" on public.magazine_editions;
create policy "Allow write editions"
  on public.magazine_editions
  for all
  using (true)
  with check (true);

-- 2. Public Storage Bucket for uploaded anniversary photos
insert into storage.buckets (id, name, public)
values ('anniversary-media', 'anniversary-media', true)
on conflict (id) do update set public = true;

-- Storage bucket policies
drop policy if exists "Public read anniversary-media" on storage.objects;
create policy "Public read anniversary-media"
  on storage.objects
  for select
  using (bucket_id = 'anniversary-media');

drop policy if exists "Allow upload anniversary-media" on storage.objects;
create policy "Allow upload anniversary-media"
  on storage.objects
  for insert
  with check (bucket_id = 'anniversary-media');

drop policy if exists "Allow update anniversary-media" on storage.objects;
create policy "Allow update anniversary-media"
  on storage.objects
  for update
  using (bucket_id = 'anniversary-media');

drop policy if exists "Allow delete anniversary-media" on storage.objects;
create policy "Allow delete anniversary-media"
  on storage.objects
  for delete
  using (bucket_id = 'anniversary-media');
