-- ============================================================
-- Kabaro Load — complete Supabase schema
-- Run this whole file once in the Supabase SQL Editor
-- (Dashboard → SQL Editor → New query → paste → Run).
-- It is idempotent: safe to run again on an existing project.
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- members
-- ------------------------------------------------------------
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  username text not null unique,
  password text,
  role text not null default 'member'
    check (role in ('member','staff','sub_admin','admin','super_admin','reseller')),
  referrer_id uuid references public.members(id) on delete set null,
  placement_id uuid references public.members(id) on delete set null,
  placement_order integer check (placement_order between 1 and 10),
  tree_level integer not null default 0,
  status text not null default 'approved'
    check (status in ('pending','approved','rejected','deleted')),
  full_name text not null,
  age integer,
  email text,
  phone text,
  address text,
  facebook_name text,
  backup_mobile text,
  referral_code text not null unique,
  direct_downlines_count integer not null default 0,
  level1_count integer not null default 0,
  level2_count integer not null default 0,
  level3_count integer not null default 0,
  total_earnings numeric(14,2) not null default 0,
  available_balance numeric(14,2) not null default 0,
  gcash_number text,
  gcash_name text,
  avatar_url text,
  approved_date timestamptz default now(),
  deleted_date timestamptz,
  is_restricted boolean not null default false,
  maintenance_override text not null default 'auto'
    check (maintenance_override in ('green','red','auto')),
  maintenance_timer_seconds integer,
  maintenance_timer_set_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- columns added after the first release
alter table public.members add column if not exists password text;
alter table public.members add column if not exists avatar_url text;
alter table public.members add column if not exists is_restricted boolean not null default false;
alter table public.members add column if not exists maintenance_override text not null default 'auto';
alter table public.members add column if not exists maintenance_timer_seconds integer;
alter table public.members add column if not exists maintenance_timer_set_at timestamptz;

-- the staff role (Staff Account / Top Up Staff)
alter table public.members drop constraint if exists members_role_check;
alter table public.members add constraint members_role_check
  check (role in ('member','staff','sub_admin','admin','super_admin','reseller'));

-- ------------------------------------------------------------
-- products (shop items + JoyTel products)
-- ------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'load',
  network text,
  description text,
  price numeric(12,2) not null default 0,
  original_price numeric(12,2),
  discount_percent numeric(6,2) not null default 0,
  load_amount numeric(12,2),
  is_active boolean not null default true,
  image_url text,
  best_seller boolean not null default false,
  joytel_enabled boolean not null default false,
  joytel_product_code text,
  joytel_type integer,
  joytel_warehouse text,
  sort_order integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products add column if not exists image_url text;
alter table public.products add column if not exists original_price numeric(12,2);
alter table public.products add column if not exists discount_percent numeric(6,2) not null default 0;
alter table public.products add column if not exists load_amount numeric(12,2);
alter table public.products add column if not exists best_seller boolean not null default false;
alter table public.products add column if not exists joytel_enabled boolean not null default false;
alter table public.products add column if not exists joytel_product_code text;
alter table public.products add column if not exists joytel_type integer;
alter table public.products add column if not exists joytel_warehouse text;
alter table public.products add column if not exists sort_order integer;

create index if not exists products_sort_order_idx on public.products (sort_order);
create index if not exists products_category_idx on public.products (category);

-- ------------------------------------------------------------
-- transactions (wallet ledger / orders)
-- ------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  type text not null,
  amount numeric(14,2) not null,
  description text,
  status text not null default 'completed'
    check (status in ('pending','completed','cancelled')),
  from_member_id uuid references public.members(id) on delete set null,
  bonus_level integer check (bonus_level between 1 and 5),
  remarks text,
  created_at timestamptz not null default now()
);

alter table public.transactions add column if not exists remarks text;

create index if not exists transactions_member_idx on public.transactions (member_id, created_at desc);

-- ------------------------------------------------------------
-- maintenance_codes
-- ------------------------------------------------------------
create table if not exists public.maintenance_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  amount numeric(14,2) not null default 0,
  is_used boolean not null default false,
  used_by_member_id uuid references public.members(id) on delete set null,
  used_at timestamptz,
  description text,
  assigned_username text,
  assigned_sub_admin_id uuid references public.members(id) on delete set null,
  redeemed_by_sub_admin_id uuid references public.members(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- conversion_requests (wallet top-up requests)
-- ------------------------------------------------------------
create table if not exists public.conversion_requests (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  amount numeric(14,2) not null,
  status text not null default 'pending'
    check (status in ('pending','approved','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- gcash_info / gcash_receipts
-- ------------------------------------------------------------
create table if not exists public.gcash_info (
  id uuid primary key default gen_random_uuid(),
  gcash_number text not null,
  gcash_name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gcash_receipts (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade,
  member_name text,
  receipt_url text not null,
  status text not null default 'pending'
    check (status in ('pending','verified','rejected')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- level_bonuses
-- ------------------------------------------------------------
create table if not exists public.level_bonuses (
  id uuid primary key default gen_random_uuid(),
  level integer not null unique check (level between 1 and 5),
  bonus_amount numeric(14,2) not null,
  is_active boolean not null default true,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- system_settings (feature flags, GCash button, JoyTel captures…)
-- ------------------------------------------------------------
create table if not exists public.system_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique,
  setting_value text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- audit_logs
-- ------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  actor_role text,
  action text not null,
  target_type text,
  target_id uuid,
  details jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================
-- Helper functions
-- ============================================================
create or replace function public.current_member_id()
returns uuid language sql stable security definer set search_path = public
as $$
  select id from public.members where auth_user_id = auth.uid() limit 1;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.members
    where auth_user_id = auth.uid()
      and role in ('admin','super_admin')
  );
$$;

-- ============================================================
-- Row Level Security
-- The app talks to Supabase directly with the anon key (its own
-- username/password login lives in members.password), so every table
-- the UI reads and writes is opened the same way the original
-- project had it. Auth is enforced by the app, not by RLS.
-- ============================================================
alter table public.members             enable row level security;
alter table public.products            enable row level security;
alter table public.transactions        enable row level security;
alter table public.maintenance_codes   enable row level security;
alter table public.conversion_requests enable row level security;
alter table public.gcash_info          enable row level security;
alter table public.gcash_receipts      enable row level security;
alter table public.level_bonuses       enable row level security;
alter table public.system_settings     enable row level security;
alter table public.audit_logs          enable row level security;

drop policy if exists "allow_all_members"             on public.members;
drop policy if exists "allow_all_products"            on public.products;
drop policy if exists "allow_all_transactions"        on public.transactions;
drop policy if exists "allow_all_maintenance_codes"   on public.maintenance_codes;
drop policy if exists "allow_all_conversion_requests" on public.conversion_requests;
drop policy if exists "allow_all_gcash_info"          on public.gcash_info;
drop policy if exists "allow_all_gcash_receipts"      on public.gcash_receipts;
drop policy if exists "allow_all_level_bonuses"       on public.level_bonuses;
drop policy if exists "allow_all_system_settings"     on public.system_settings;
drop policy if exists "allow_all_audit_logs"          on public.audit_logs;

create policy "allow_all_members"             on public.members             for all using (true) with check (true);
create policy "allow_all_products"            on public.products            for all using (true) with check (true);
create policy "allow_all_transactions"        on public.transactions        for all using (true) with check (true);
create policy "allow_all_maintenance_codes"   on public.maintenance_codes   for all using (true) with check (true);
create policy "allow_all_conversion_requests" on public.conversion_requests for all using (true) with check (true);
create policy "allow_all_gcash_info"          on public.gcash_info          for all using (true) with check (true);
create policy "allow_all_gcash_receipts"      on public.gcash_receipts      for all using (true) with check (true);
create policy "allow_all_level_bonuses"       on public.level_bonuses       for all using (true) with check (true);
create policy "allow_all_system_settings"     on public.system_settings     for all using (true) with check (true);
create policy "allow_all_audit_logs"          on public.audit_logs          for all using (true) with check (true);

-- ============================================================
-- Maintenance status + redemption (used by the members' codes)
-- ============================================================
create or replace function public.compute_maintenance_status(p_member_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare m public.members%rowtype; last_used timestamptz; seconds_left bigint;
begin
  select * into m from public.members where id = p_member_id;
  if m.maintenance_override = 'green' then
    return jsonb_build_object('isGreen', true, 'secondsLeft', null, 'neverRedeemed', false);
  end if;
  if m.maintenance_override = 'red' then
    return jsonb_build_object('isGreen', false, 'secondsLeft', 0, 'neverRedeemed', false);
  end if;
  if m.maintenance_timer_seconds is not null and m.maintenance_timer_set_at is not null then
    seconds_left := greatest(0, m.maintenance_timer_seconds - extract(epoch from (now() - m.maintenance_timer_set_at))::bigint);
    return jsonb_build_object('isGreen', seconds_left > 0, 'secondsLeft', seconds_left, 'neverRedeemed', false);
  end if;
  select max(used_at) into last_used from public.maintenance_codes
    where used_by_member_id = p_member_id and is_used = true;
  if last_used is not null then
    seconds_left := greatest(0, 2592000 - extract(epoch from (now() - last_used))::bigint);
    return jsonb_build_object('isGreen', seconds_left > 0, 'secondsLeft', seconds_left, 'neverRedeemed', false);
  end if;
  seconds_left := greatest(0, 432000 - extract(epoch from (now() - coalesce(m.approved_date, m.created_at)))::bigint);
  return jsonb_build_object('isGreen', seconds_left > 0, 'secondsLeft', seconds_left, 'neverRedeemed', true);
end $$;

create or replace function public.redeem_maintenance_code(p_code text, p_member_id uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare c public.maintenance_codes%rowtype; m public.members%rowtype; u public.members%rowtype;
        lvl integer; bonus numeric;
begin
  select * into m from public.members where id = p_member_id and status = 'approved' for update;
  if not found then raise exception 'Member not found'; end if;

  select * into c from public.maintenance_codes where code = p_code for update;
  if not found then raise exception 'Maintenance code not found'; end if;
  if c.is_used then raise exception 'Maintenance code has already been used'; end if;
  if c.assigned_username is not null and c.assigned_username <> m.username then
    raise exception 'This code is locked to another username';
  end if;
  if c.assigned_sub_admin_id is not null and c.assigned_sub_admin_id <> p_member_id and m.role <> 'admin' then
    raise exception 'Code is assigned to another sub-admin';
  end if;

  update public.maintenance_codes
     set is_used = true, used_by_member_id = p_member_id, used_at = now()
   where id = c.id;

  update public.members
     set maintenance_timer_seconds = null, maintenance_timer_set_at = null, updated_at = now()
   where id = p_member_id;

  for lvl in 1..5 loop
    if lvl = 1 then
      select * into u from public.members where id = m.referrer_id and status = 'approved';
    else
      select * into u from public.members
        where id = (select placement_id from public.members where id = u.id) and status = 'approved';
    end if;
    exit when not found;
    if u.id = p_member_id then continue; end if;
    if (public.compute_maintenance_status(u.id)->>'isGreen')::boolean then
      select bonus_amount into bonus from public.level_bonuses where level = lvl and is_active = true;
      if bonus is not null then
        insert into public.transactions(member_id, type, amount, description, status, from_member_id, bonus_level)
        values (u.id, 'level_bonus', bonus, 'Level ' || lvl || ' bonus from maintenance redemption', 'completed', p_member_id, lvl);
        update public.members
           set total_earnings = total_earnings + bonus,
               available_balance = available_balance + bonus,
               updated_at = now()
         where id = u.id;
      end if;
    end if;
  end loop;

  return jsonb_build_object('success', true, 'code', c.code, 'member_id', p_member_id);
end $$;

-- ============================================================
-- Default settings used by the UI
-- ============================================================
insert into public.system_settings (setting_key, setting_value) values
  ('withdrawal_minimum_amount', '300'),
  ('tab_monitoring_visible', 'true'),
  ('tab_subadmin_visible', 'true'),
  ('tab_terms_visible', 'true'),
  ('tab_complan_visible', 'true'),
  ('best_sellers_hidden', 'false'),
  ('export_csv_hidden', 'false'),
  ('gcash_button_visible', 'true'),
  ('joytel_pages_hidden', 'false'),
  ('topups_joytel_orders_hidden', 'false')
on conflict (setting_key) do nothing;

-- ============================================================
-- Default super admin — log in with admin / admin123 and change
-- the password immediately from the app.
-- ============================================================
insert into public.members (username, password, full_name, referral_code, status, role, tree_level)
values ('admin', 'admin123', 'Administrator', 'ADMIN001', 'approved', 'super_admin', 0)
on conflict (username) do nothing;

-- ============================================================
-- Default level bonuses (₱ per level, editable in the admin panel)
-- ============================================================
insert into public.level_bonuses (level, bonus_amount, description) values
  (1, 50,  'Level 1 bonus'),
  (2, 25,  'Level 2 bonus'),
  (3, 15,  'Level 3 bonus'),
  (4, 10,  'Level 4 bonus'),
  (5, 5,   'Level 5 bonus')
on conflict (level) do nothing;
