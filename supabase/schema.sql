-- Run this once in the Supabase SQL Editor for this project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_name text not null references public.categories(name) on update cascade,
  description text not null default '',
  price numeric(12,2) not null check (price >= 0),
  image_url text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  address text,
  notes text,
  fulfillment text not null check (fulfillment in ('collection', 'delivery')),
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready_for_collection', 'completed', 'cancelled')),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0)
);

create table if not exists public.repair_bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  contact_number text not null,
  phone_brand text not null,
  phone_model text not null,
  fault_description text not null,
  preferred_date date,
  additional_information text,
  internal_notes text,
  status text not null default 'pending' check (status in ('pending', 'diagnosing', 'in_progress', 'ready', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null unique,
  description text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.business_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists products_category_name_idx on public.products(category_name);
create index if not exists products_availability_idx on public.products(is_available);
create index if not exists orders_status_created_idx on public.orders(status, created_at desc);
create index if not exists repair_bookings_status_created_idx on public.repair_bookings(status, created_at desc);
create index if not exists order_items_order_id_idx on public.order_items(order_id);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.repair_bookings enable row level security;
alter table public.services enable row level security;
alter table public.business_settings enable row level security;

create policy "Profiles can be read by their owner" on public.profiles
for select to authenticated using (id = (select auth.uid()) or public.is_admin());
create policy "Admins manage profiles" on public.profiles
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Categories are publicly readable" on public.categories
for select to anon, authenticated using (true);
create policy "Admins manage categories" on public.categories
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Available products are public" on public.products
for select to anon, authenticated using (is_available = true);
create policy "Admins manage products" on public.products
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Admins manage orders" on public.orders
for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Admins manage order items" on public.order_items
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Customers can submit repair requests" on public.repair_bookings
for insert to anon, authenticated with check (
  length(trim(customer_name)) between 1 and 120
  and length(trim(contact_number)) between 4 and 40
  and length(trim(phone_brand)) between 1 and 80
  and length(trim(phone_model)) between 1 and 120
  and length(trim(fault_description)) between 1 and 3000
  and internal_notes is null and status = 'pending'
);
create policy "Admins manage repair requests" on public.repair_bookings
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "Active services are public" on public.services
for select to anon, authenticated using (is_active = true);
create policy "Admins manage services" on public.services
for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "Business settings are publicly readable" on public.business_settings
for select to anon, authenticated using (true);
create policy "Admins manage business settings" on public.business_settings
for all to authenticated using (public.is_admin()) with check (public.is_admin());

create or replace function public.create_customer_order(
  p_customer_name text, p_phone text, p_address text, p_notes text,
  p_fulfillment text, p_items jsonb
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_order_id uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_total numeric(12,2) := 0;
begin
  if length(trim(coalesce(p_customer_name, ''))) not between 1 and 120
    or length(trim(coalesce(p_phone, ''))) not between 4 and 40
    or p_fulfillment not in ('collection', 'delivery')
    or jsonb_typeof(p_items) <> 'array'
    or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Please provide valid contact and order details.';
  end if;
  if p_fulfillment = 'delivery' and length(trim(coalesce(p_address, ''))) = 0 then
    raise exception 'A delivery address is required for delivery requests.';
  end if;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity not between 1 and 50 then raise exception 'Invalid product quantity.'; end if;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_available = true;
    if not found then raise exception 'A selected product is no longer available.'; end if;
    v_total := v_total + (v_product.price * v_quantity);
  end loop;
  insert into public.orders (customer_name, phone, address, notes, fulfillment, total_amount)
  values (trim(p_customer_name), trim(p_phone), nullif(trim(coalesce(p_address, '')), ''),
    nullif(trim(coalesce(p_notes, '')), ''), p_fulfillment, v_total)
  returning id into v_order_id;
  for v_item in select value from jsonb_array_elements(p_items) loop
    v_quantity := (v_item ->> 'quantity')::integer;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_available = true;
    insert into public.order_items (order_id, product_id, product_name, quantity, unit_price, subtotal)
    values (v_order_id, v_product.id, v_product.name, v_quantity, v_product.price, v_product.price * v_quantity);
  end loop;
  return v_order_id;
end;
$$;
revoke all on function public.create_customer_order(text, text, text, text, text, jsonb) from public;
grant execute on function public.create_customer_order(text, text, text, text, text, jsonb) to anon, authenticated;

insert into public.categories (name, slug) values
  ('Charging', 'charging'), ('Audio', 'audio'), ('Phone protection', 'phone-protection'),
  ('Power', 'power'), ('Storage', 'storage'), ('Other accessories', 'other-accessories')
on conflict (name) do nothing;

insert into public.services (title, description, sort_order) values
  ('LCD & screen replacement', 'Cracked, blank, or damaged displays. Tell us your phone model and what happened.', 1),
  ('Touchscreen replacement', 'Unresponsive or inaccurate touch? We can diagnose the screen and touch layer.', 2),
  ('Charging port repairs', 'Loose connections, slow charging, or a port that no longer responds.', 3),
  ('Battery replacement', 'For phones that drain quickly, switch off unexpectedly, or struggle to hold charge.', 4),
  ('Power problems & dead phones', 'We investigate devices that will not turn on, restart, or stay powered.', 5),
  ('Motherboard repairs', 'Board-level troubleshooting for complex power, charging, and connection faults.', 6),
  ('Water damage diagnosis', 'Prompt assessment after liquid exposure helps determine what can be done next.', 7),
  ('Speaker repairs', 'Get help with muffled, quiet, distorted, or silent phone speakers.', 8),
  ('Microphone repairs', 'Troubleshoot call, voice note, and recording microphone issues.', 9),
  ('Camera repairs', 'Blur, focus, camera app, or lens issues can be checked by our technicians.', 10),
  ('Network & signal problems', 'Help diagnosing SIM, mobile network, Wi-Fi, and signal issues.', 11),
  ('Software installation & flashing', 'Software restoration and installation options for supported phone models.', 12),
  ('Phone unlocking', 'Ask about supported unlocking services and what proof of ownership is required.', 13),
  ('FRP & software troubleshooting', 'Software troubleshooting for eligible devices. Proof of ownership may be required.', 14),
  ('General phone diagnostics', 'Not sure what is wrong? Start with a clear assessment of the symptoms.', 15)
on conflict (title) do nothing;

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true) on conflict (id) do nothing;
create policy "Product images are publicly readable" on storage.objects
for select to anon, authenticated using (bucket_id = 'product-images');
create policy "Admins upload product images" on storage.objects
for insert to authenticated with check (bucket_id = 'product-images' and public.is_admin());
create policy "Admins update product images" on storage.objects
for update to authenticated using (bucket_id = 'product-images' and public.is_admin())
with check (bucket_id = 'product-images' and public.is_admin());
create policy "Admins delete product images" on storage.objects
for delete to authenticated using (bucket_id = 'product-images' and public.is_admin());

-- After creating the owner's Auth user, promote that exact user in SQL Editor:
-- update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'owner@example.com');
