create extension if not exists pgcrypto;
create table if not exists profiles (id uuid primary key default gen_random_uuid(), clerk_user_id text unique not null, name text, email text, phone text, avatar_url text, created_at timestamptz default now());
create table if not exists providers (id uuid primary key default gen_random_uuid(), owner_id text, name text not null, category text not null, location text, rating numeric default 5, image text, description text, available_days text default 'Mon,Tue,Wed,Thu,Fri,Sat', available_start text default '09:00', available_end text default '18:00', created_at timestamptz default now());
create table if not exists products (id uuid primary key default gen_random_uuid(), owner_id text, name text not null, seller text not null, category text, price integer not null, image text, description text, created_at timestamptz default now());
create table if not exists bookings (id uuid primary key default gen_random_uuid(), clerk_user_id text not null, provider_id uuid references providers(id), slot text not null, phone text not null, status text default 'pending', created_at timestamptz default now());
create table if not exists orders (id uuid primary key default gen_random_uuid(), clerk_user_id text not null, product_id uuid references products(id), amount integer not null, phone text not null, status text default 'pending', created_at timestamptz default now());
create table if not exists payments (id uuid primary key default gen_random_uuid(), clerk_user_id text not null, order_id uuid references orders(id), booking_id uuid references bookings(id), phone text not null, amount integer not null, checkout_request_id text, status text default 'pending', created_at timestamptz default now());
alter table providers add column if not exists owner_id text;
alter table providers add column if not exists available_days text default 'Mon,Tue,Wed,Thu,Fri,Sat';
alter table providers add column if not exists available_start text default '09:00';
alter table providers add column if not exists available_end text default '18:00';
alter table products add column if not exists owner_id text;
alter table products add column if not exists category text;
create index if not exists providers_owner_idx on providers(owner_id);
create index if not exists products_owner_idx on products(owner_id);


create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null,
  type text not null,
  title text not null,
  body text,
  link_type text,
  link_id text,
  read boolean default false,
  created_at timestamptz default now()
);
create index if not exists notifications_user_idx on notifications(clerk_user_id, created_at desc);
create index if not exists notifications_unread_idx on notifications(clerk_user_id, read);
