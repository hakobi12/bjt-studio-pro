-- BJT Studio Pro — Supabase Schema v42 (Auth + Cloud Progress Sync + Multi-Plan VietQR + Coupons & Affiliate)
-- Run this SQL once in Supabase Dashboard -> SQL Editor (idempotent: safe to re-run anytime)

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  tier text not null default 'free' check (tier in ('free', 'pro', 'b2b')),
  expires_at timestamptz,
  last_order_code text,
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_orders (
  order_code text primary key,
  user_id uuid references auth.users(id) on delete set null,
  email text,
  plan text not null default 'pro_6m',
  amount_vnd integer not null default 499000,
  coupon_code text,
  discount_vnd integer not null default 0,
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired')),
  gateway_ref text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

-- Safe idempotent upgrades for existing databases
alter table public.payment_orders add column if not exists coupon_code text;
alter table public.payment_orders add column if not exists discount_vnd integer not null default 0;

create index if not exists idx_payment_orders_user_id on public.payment_orders (user_id);
create index if not exists idx_payment_orders_status_created on public.payment_orders (status, created_at desc);

create table if not exists public.coupons (
  code text primary key,
  discount_percent integer not null default 0 check (discount_percent between 0 and 90),
  discount_vnd integer not null default 0 check (discount_vnd >= 0),
  affiliate_name text default '',
  max_uses integer not null default 1000,
  used_count integer not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_orders enable row level security;
alter table public.coupons enable row level security;

-- Profiles: users read/update only their own row
drop policy if exists "profiles_self_select" on public.profiles;
create policy "profiles_self_select" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "profiles_self_upsert" on public.profiles;
create policy "profiles_self_upsert" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "profiles_self_update" on public.profiles;
create policy "profiles_self_update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Progress: users read/write only their own cloud sync payload
drop policy if exists "progress_self_all" on public.user_progress;
create policy "progress_self_all" on public.user_progress
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Subscriptions: users can ONLY read their own tier (writes come strictly from service_role webhook/admin!)
drop policy if exists "subs_self_select" on public.subscriptions;
create policy "subs_self_select" on public.subscriptions for select to authenticated using ((select auth.uid()) = user_id);

-- Payment orders: users can read/create their own pending orders (status=paid written strictly by webhook/admin!)
drop policy if exists "orders_self_select" on public.payment_orders;
create policy "orders_self_select" on public.payment_orders for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "orders_self_insert" on public.payment_orders;
create policy "orders_self_insert" on public.payment_orders
  for insert to authenticated with check ((select auth.uid()) = user_id and status = 'pending');

-- Coupons: server-only via /api/coupon & /api/admin (no direct anon table dump)
drop policy if exists "coupons_no_public" on public.coupons;

-- Seed default launch coupons (safe to re-run)
insert into public.coupons (code, discount_percent, discount_vnd, affiliate_name, max_uses, active)
values
  ('KHAITRUONG', 20, 0, 'Chiến dịch Ra mắt', 500, true),
  ('SENPAI15', 15, 0, 'Cộng đồng BrSE / Senpai', 1000, true),
  ('BJT50K', 0, 50000, 'Ưu đãi Thành viên mới', 1000, true)
on conflict (code) do nothing;

-- Auto-create profile & free subscription row on Google/Email sign-up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, tier)
  values (new.id, 'free')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
