create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  description text,
  address text,
  visual_reference text,
  whatsapp_number text not null,
  image_url text,
  gallery_urls text[] not null default '{}',
  latitude double precision,
  longitude double precision,
  has_delivery boolean not null default false,
  manual_status boolean,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Compatibilidad para instalaciones previas (evita errores por columnas faltantes)
alter table public.businesses add column if not exists owner_id uuid references auth.users(id) on delete set null;
alter table public.businesses add column if not exists category_id uuid references public.categories(id) on delete set null;
alter table public.businesses add column if not exists address text;
alter table public.businesses add column if not exists visual_reference text;
alter table public.businesses add column if not exists gallery_urls text[] not null default '{}';
alter table public.businesses add column if not exists latitude double precision;
alter table public.businesses add column if not exists longitude double precision;
alter table public.businesses add column if not exists manual_status boolean;
alter table public.businesses add column if not exists is_active boolean not null default true;
alter table public.businesses add column if not exists updated_at timestamptz not null default now();

create table if not exists public.business_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  open_time time not null,
  close_time time not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, day_of_week)
);

alter table public.business_hours add column if not exists updated_at timestamptz not null default now();

create table if not exists public.business_catalog_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  description text,
  price numeric(10,2),
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.business_catalog_items add column if not exists updated_at timestamptz not null default now();

create table if not exists public.business_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  product_id uuid references public.business_catalog_items(id) on delete set null,
  event_type text not null,
  metadata jsonb,
  created_at timestamptz not null default now(),
  check (event_type in ('business_view', 'whatsapp_click', 'product_click'))
);

create index if not exists idx_businesses_owner_active on public.businesses(owner_id, is_active);
create index if not exists idx_businesses_category_active on public.businesses(category_id, is_active);
create index if not exists idx_catalog_business on public.business_catalog_items(business_id);
create index if not exists idx_hours_business on public.business_hours(business_id);
create index if not exists idx_events_business on public.business_events(business_id);
create index if not exists idx_events_type_created on public.business_events(event_type, created_at desc);

do $$
begin
  update public.businesses
  set latitude = null
  where latitude is not null
    and (latitude < -90 or latitude > 90);

  update public.businesses
  set longitude = null
  where longitude is not null
    and (longitude < -180 or longitude > 180);

  if not exists (
    select 1 from pg_constraint where conname = 'businesses_latitude_range_chk'
  ) then
    alter table public.businesses
      add constraint businesses_latitude_range_chk
      check (latitude is null or (latitude >= -90 and latitude <= 90));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'businesses_longitude_range_chk'
  ) then
    alter table public.businesses
      add constraint businesses_longitude_range_chk
      check (longitude is null or (longitude >= -180 and longitude <= 180));
  end if;
end $$;

create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_businesses_updated_at on public.businesses;
create trigger trg_businesses_updated_at
before update on public.businesses
for each row execute function public.set_updated_at();

drop trigger if exists trg_business_hours_updated_at on public.business_hours;
create trigger trg_business_hours_updated_at
before update on public.business_hours
for each row execute function public.set_updated_at();

drop trigger if exists trg_catalog_updated_at on public.business_catalog_items;
create trigger trg_catalog_updated_at
before update on public.business_catalog_items
for each row execute function public.set_updated_at();

alter table public.categories enable row level security;
alter table public.businesses enable row level security;
alter table public.business_hours enable row level security;
alter table public.business_catalog_items enable row level security;
alter table public.business_events enable row level security;

drop policy if exists "Categories are readable by anyone" on public.categories;
create policy "Categories are readable by anyone"
on public.categories for select
using (true);

drop policy if exists "Businesses are readable by anyone" on public.businesses;
drop policy if exists "Permitir lectura pública de negocios" on public.businesses;
create policy "Businesses are readable by anyone"
on public.businesses for select
using (is_active = true or owner_id = auth.uid());

drop policy if exists "insert_businesses_anon" on public.businesses;
drop policy if exists "insert_businesses_authenticated" on public.businesses;
drop policy if exists "Owners can insert businesses" on public.businesses;
create policy "Owners can insert businesses"
on public.businesses for insert
with check (auth.uid() is not null and owner_id = auth.uid());

drop policy if exists "Owners can update businesses" on public.businesses;
create policy "Owners can update businesses"
on public.businesses for update
using (auth.uid() = owner_id)
with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete businesses" on public.businesses;
create policy "Owners can delete businesses"
on public.businesses for delete
using (auth.uid() = owner_id);

drop policy if exists "Hours are readable by anyone" on public.business_hours;
create policy "Hours are readable by anyone"
on public.business_hours for select
using (
  exists (
    select 1
    from public.businesses b
    where b.id = business_hours.business_id
      and (b.is_active = true or b.owner_id = auth.uid())
  )
);

drop policy if exists "Owners can manage hours" on public.business_hours;
create policy "Owners can manage hours"
on public.business_hours for all
using (
  exists (
    select 1
    from public.businesses b
    where b.id = business_hours.business_id
      and b.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.businesses b
    where b.id = business_hours.business_id
      and b.owner_id = auth.uid()
  )
);

drop policy if exists "Catalog is readable by anyone" on public.business_catalog_items;
create policy "Catalog is readable by anyone"
on public.business_catalog_items for select
using (
  exists (
    select 1
    from public.businesses b
    where b.id = business_catalog_items.business_id
      and (b.is_active = true or b.owner_id = auth.uid())
  )
);

drop policy if exists "Owners can manage catalog" on public.business_catalog_items;
create policy "Owners can manage catalog"
on public.business_catalog_items for all
using (
  exists (
    select 1
    from public.businesses b
    where b.id = business_catalog_items.business_id
      and b.owner_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.businesses b
    where b.id = business_catalog_items.business_id
      and b.owner_id = auth.uid()
  )
);

drop policy if exists "Anyone can insert business events" on public.business_events;
create policy "Anyone can insert business events"
on public.business_events for insert
with check (
  exists (
    select 1
    from public.businesses b
    where b.id = business_events.business_id
      and b.is_active = true
  )
);

drop policy if exists "Owners can read business events" on public.business_events;
create policy "Owners can read business events"
on public.business_events for select
using (
  exists (
    select 1
    from public.businesses b
    where b.id = business_events.business_id
      and b.owner_id = auth.uid()
  )
);

insert into public.categories (name)
select 'Comida'
where not exists (select 1 from public.categories where name = 'Comida');

insert into public.categories (name)
select 'Servicios'
where not exists (select 1 from public.categories where name = 'Servicios');

insert into public.categories (name)
select 'Farmacia'
where not exists (select 1 from public.categories where name = 'Farmacia');

insert into public.categories (name)
select 'Hogar'
where not exists (select 1 from public.categories where name = 'Hogar');

insert into public.categories (name)
select 'Mascotas'
where not exists (select 1 from public.categories where name = 'Mascotas');

insert into storage.buckets (id, name, public)
values ('business-media', 'business-media', true)
on conflict (id) do nothing;

drop policy if exists "Public can read business media" on storage.objects;
create policy "Public can read business media"
on storage.objects for select
using (bucket_id = 'business-media');

drop policy if exists "Authenticated users can upload business media" on storage.objects;
create policy "Authenticated users can upload business media"
on storage.objects for insert
to authenticated
with check (bucket_id = 'business-media');

drop policy if exists "Users can update own business media" on storage.objects;
create policy "Users can update own business media"
on storage.objects for update
to authenticated
using (bucket_id = 'business-media' and owner = auth.uid())
with check (bucket_id = 'business-media' and owner = auth.uid());

drop policy if exists "Users can delete own business media" on storage.objects;
create policy "Users can delete own business media"
on storage.objects for delete
to authenticated
using (bucket_id = 'business-media' and owner = auth.uid());

-- Fuerza recarga del cache de esquema de PostgREST
notify pgrst, 'reload schema';
