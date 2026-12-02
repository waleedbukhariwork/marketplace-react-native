-- =============================================================================
-- Electra Marketplace: public catalog
--
-- Categories, brands, products, variants, typed specifications and images.
--
-- Security model (docs/DATABASE.md, docs/SECURITY.md):
--   * Catalog tables are read-only for clients. Writes arrive later through trusted functions
--     (vendor tooling) and today only through migrations and the local seed.
--   * Everyone (anon included) reads only what is listed: an active product of an active store,
--     in active categories and brands, with at least one active variant. `products.is_listed`
--     holds that decision and is maintained by triggers, so policies stay one indexed predicate.
--   * Stock counts are never readable: clients see an availability band instead.
--   * Paginated reads follow ADR-030: `{ items, next_cursor }`, keyset order, opaque cursors,
--     SQLSTATE EL100 for a cursor the server can no longer honour.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Stores: protect commercial history, and let the public read active stores.
-- -----------------------------------------------------------------------------

-- Products (and later orders) reference stores: deleting a vendor must never cascade them away.
alter table public.stores
  drop constraint stores_owner_id_fkey,
  add constraint stores_owner_id_fkey
    foreign key (owner_id) references public.profiles (id) on delete restrict;

-- Active stores become readable by everyone, so no client role may select `owner_id` (a user
-- id). Owners still find their row: policies can filter on a column the caller cannot select.
revoke select on table public.stores from authenticated;
grant select (id, store_name, slug, description, logo_url) on table public.stores to anon;
grant select (id, store_name, slug, description, logo_url, status, created_at, updated_at)
  on table public.stores to authenticated;

create policy "stores: anyone can read active stores"
  on public.stores
  for select
  to anon, authenticated
  using (status = 'active');

-- -----------------------------------------------------------------------------
-- Enumerated types
-- -----------------------------------------------------------------------------
create type public.product_status as enum ('draft', 'pending_review', 'active', 'rejected', 'archived');
create type public.product_condition as enum ('new', 'open_box', 'refurbished', 'used');
create type public.warranty_type as enum ('brand_official', 'seller', 'international', 'none');
-- Pakistan Telecommunication Authority approval; unapproved phones are blocked on local networks.
create type public.pta_status as enum ('approved', 'not_required', 'non_pta');
create type public.spec_data_type as enum ('text', 'number', 'boolean');
create type public.stock_availability as enum ('in_stock', 'low_stock', 'out_of_stock');

-- -----------------------------------------------------------------------------
-- Categories (at most three levels; `path` = ancestors and self, maintained by trigger)
-- -----------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete restrict,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 60),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  -- Mapped to platform symbols in the app; an allow-list there, a shape check here.
  icon_key text not null default 'generic' check (icon_key ~ '^[a-z][a-z_]{0,31}$'),
  position smallint not null default 0 check (position >= 0),
  depth smallint not null default 0 check (depth between 0 and 2),
  path uuid[] not null default '{}',
  is_active boolean not null default true,
  -- Active, and so is every ancestor. Trigger-maintained; the read policy is this one column.
  chain_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index categories_parent_position_idx on public.categories (parent_id, position);

-- -----------------------------------------------------------------------------
-- Brands
-- -----------------------------------------------------------------------------
create table public.brands (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 60),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 60),
  logo_key text check (logo_key is null or logo_key ~ '^[a-z0-9][a-z0-9/_.-]{2,200}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index brands_name_unique_idx on public.brands (lower(name));

-- -----------------------------------------------------------------------------
-- Products
-- -----------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores (id) on delete restrict,
  category_id uuid not null references public.categories (id) on delete restrict,
  brand_id uuid references public.brands (id) on delete restrict,
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 140),
  title text not null check (title = btrim(title) and char_length(title) between 3 and 200),
  description text check (description is null or char_length(description) <= 5000),
  -- Names of the variant dimensions, e.g. {Memory, Colour}; every variant has one value each.
  option_names text[] not null default '{}' check (cardinality(option_names) <= 3),
  condition public.product_condition not null default 'new',
  condition_grade text check (condition_grade in ('A', 'B', 'C')),
  warranty_type public.warranty_type not null default 'none',
  warranty_months smallint not null default 0 check (warranty_months between 0 and 60),
  pta_status public.pta_status not null default 'not_required',
  status public.product_status not null default 'draft',
  published_at timestamptz,
  deleted_at timestamptz,
  -- Derived by triggers; never written by clients.
  category_path uuid[] not null default '{}',
  is_listed boolean not null default false,
  currency char(3) not null default 'PKR' check (currency = 'PKR'),
  price_minor bigint check (price_minor is null or price_minor > 0),
  compare_at_minor bigint check (compare_at_minor is null or compare_at_minor > price_minor),
  in_stock boolean not null default false,
  rating_avg numeric(2, 1) not null default 0 check (rating_avg between 0 and 5),
  rating_count integer not null default 0 check (rating_count >= 0),
  sold_count integer not null default 0 check (sold_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_grade_matches_condition
    check ((condition = 'refurbished') = (condition_grade is not null)),
  constraint products_warranty_months_match_type
    check ((warranty_type = 'none') = (warranty_months = 0))
);

comment on column public.products.is_listed is
  'Visible to everyone: active, published, not deleted, with an active store, category chain and brand, and a price. Trigger-maintained.';

create index products_store_idx on public.products (store_id);
create index products_category_idx on public.products (category_id);
create index products_brand_idx on public.products (brand_id);
-- Listing indexes are partial: only listed rows are ever paged.
create index products_listed_category_path_idx on public.products using gin (category_path) where is_listed;
create index products_listed_popular_idx on public.products (sold_count desc, id desc) where is_listed;
create index products_listed_newest_idx on public.products (published_at desc, id desc) where is_listed;
create index products_listed_price_idx on public.products (price_minor, id) where is_listed;
create index products_listed_rating_idx on public.products (rating_avg desc, id desc) where is_listed;

-- -----------------------------------------------------------------------------
-- Variants (price and stock live here)
-- -----------------------------------------------------------------------------
create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete restrict,
  sku text not null check (sku ~ '^[A-Za-z0-9._-]{1,64}$'),
  option_values text[] not null default '{}',
  -- Upper bound: Rs 100 crore, far above any single item, to catch unit mistakes.
  price_minor bigint not null check (price_minor > 0 and price_minor <= 100000000000),
  compare_at_minor bigint check (compare_at_minor is null or compare_at_minor > price_minor),
  currency char(3) not null default 'PKR' check (currency = 'PKR'),
  stock_on_hand integer not null default 0 check (stock_on_hand >= 0),
  max_per_order smallint not null default 5 check (max_per_order between 1 and 10),
  position smallint not null default 0 check (position >= 0),
  is_active boolean not null default true,
  -- Public stand-ins for the private stock count. The low-stock threshold (5) is product copy:
  -- keep in step with the app's "Only N left" message.
  availability public.stock_availability generated always as (
    case
      when stock_on_hand = 0 then 'out_of_stock'::public.stock_availability
      when stock_on_hand <= 5 then 'low_stock'::public.stock_availability
      else 'in_stock'::public.stock_availability
    end
  ) stored,
  low_stock_count smallint generated always as (
    case when stock_on_hand between 1 and 5 then stock_on_hand::smallint end
  ) stored,
  -- What one order may take. Reveals stock only below max_per_order (at most 10), as any cap must.
  purchasable_max smallint generated always as (
    least(max_per_order::integer, stock_on_hand)::smallint
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, option_values),
  unique (product_id, sku)
);

create index product_variants_product_idx on public.product_variants (product_id);

-- -----------------------------------------------------------------------------
-- Images: renditions live in Storage at `<storage_key>/<width>.webp`.
-- -----------------------------------------------------------------------------
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete restrict,
  variant_id uuid references public.product_variants (id) on delete restrict,
  storage_key text not null check (storage_key ~ '^[a-z0-9][a-z0-9/_-]{2,200}$' and storage_key !~ '//'),
  position smallint not null check (position between 0 and 19),
  width integer not null check (width between 1 and 10000),
  height integer not null check (height between 1 and 10000),
  alt_text text not null check (alt_text = btrim(alt_text) and char_length(alt_text) between 1 and 200),
  -- Shown while the image loads; matches the photo's average colour.
  placeholder_color text check (placeholder_color is null or placeholder_color ~ '^#[0-9A-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (product_id, position)
);

create index product_images_variant_idx on public.product_images (variant_id);

-- -----------------------------------------------------------------------------
-- Specifications: typed attributes, a per-category template and per-product values.
-- -----------------------------------------------------------------------------
create table public.spec_attributes (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  label text not null check (label = btrim(label) and char_length(label) between 1 and 60),
  data_type public.spec_data_type not null,
  unit text check (unit is null or char_length(unit) between 1 and 12),
  group_key text not null default 'general' check (group_key ~ '^[a-z][a-z_]{0,31}$'),
  is_filterable boolean not null default false,
  is_comparable boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.category_spec_attributes (
  category_id uuid not null references public.categories (id) on delete restrict,
  attribute_id uuid not null references public.spec_attributes (id) on delete restrict,
  position smallint not null default 0 check (position >= 0),
  is_required boolean not null default false,
  primary key (category_id, attribute_id)
);

create index category_spec_attributes_attribute_idx on public.category_spec_attributes (attribute_id);

-- Several values per attribute are allowed (a phone sold with 8 GB and 12 GB of RAM).
create table public.product_specs (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete restrict,
  attribute_id uuid not null references public.spec_attributes (id) on delete restrict,
  value_text text check (value_text is null or (value_text = btrim(value_text) and char_length(value_text) between 1 and 200)),
  value_number numeric check (value_number is null or value_number between -1000000000 and 1000000000),
  value_bool boolean,
  position smallint not null default 0 check (position >= 0),
  constraint product_specs_one_value
    check (num_nonnulls(value_text, value_number, value_bool) = 1),
  constraint product_specs_unique_value
    unique nulls not distinct (product_id, attribute_id, value_text, value_number, value_bool)
);

create index product_specs_product_idx on public.product_specs (product_id);
create index product_specs_attribute_number_idx on public.product_specs (attribute_id, value_number);
create index product_specs_attribute_text_idx on public.product_specs (attribute_id, value_text);

-- -----------------------------------------------------------------------------
-- updated_at maintenance
-- -----------------------------------------------------------------------------
create trigger categories_set_updated_at before update on public.categories
  for each row execute function private.set_updated_at();
create trigger brands_set_updated_at before update on public.brands
  for each row execute function private.set_updated_at();
create trigger products_set_updated_at before update on public.products
  for each row execute function private.set_updated_at();
create trigger product_variants_set_updated_at before update on public.product_variants
  for each row execute function private.set_updated_at();
create trigger spec_attributes_set_updated_at before update on public.spec_attributes
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Derived data. Trigger functions are SECURITY DEFINER so derived columns are computed from
-- the whole catalog regardless of who writes; they live in `private` and are not executable
-- by client roles.
-- -----------------------------------------------------------------------------

create function private.categories_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent public.categories;
begin
  if tg_op = 'UPDATE'
    and new.parent_id is distinct from old.parent_id
    and exists (select 1 from public.categories c where c.parent_id = new.id)
  then
    raise exception 'move child categories before moving their parent' using errcode = '23514';
  end if;

  if new.parent_id is null then
    new.depth := 0;
    new.path := array[new.id];
    new.chain_active := new.is_active;
    return new;
  end if;

  select * into v_parent from public.categories where id = new.parent_id;
  if not found then
    raise exception 'parent category % does not exist', new.parent_id using errcode = '23503';
  end if;
  if new.id = any (v_parent.path) then
    raise exception 'a category cannot be its own ancestor' using errcode = '23514';
  end if;
  if v_parent.depth >= 2 then
    raise exception 'categories nest at most three levels' using errcode = '23514';
  end if;

  new.depth := v_parent.depth + 1;
  new.path := v_parent.path || new.id;
  new.chain_active := new.is_active and v_parent.chain_active;
  return new;
end;
$$;

-- Every update, so `depth`, `path` and `chain_active` can never be written directly.
create trigger categories_before_write
  before insert or update on public.categories
  for each row execute function private.categories_before_write();

-- Children re-derive `chain_active` from their parent (their before trigger does it).
create function private.propagate_category_chain()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.categories set chain_active = chain_active where parent_id = new.id;
  return null;
end;
$$;

create trigger categories_propagate_chain
  after update on public.categories
  for each row when (old.chain_active is distinct from new.chain_active)
  execute function private.propagate_category_chain();

create function private.products_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path uuid[];
  v_category_chain_active boolean;
  v_store_active boolean;
  v_brand_active boolean;
begin
  if tg_op = 'UPDATE'
    and new.option_names is distinct from old.option_names
    and exists (
      select 1 from public.product_variants v
      where v.product_id = new.id and cardinality(v.option_values) <> cardinality(new.option_names)
    )
  then
    raise exception 'a variant needs exactly one value per product option' using errcode = '23514';
  end if;

  select c.path, c.chain_active into v_path, v_category_chain_active
  from public.categories c
  where c.id = new.category_id;

  select s.status = 'active' into v_store_active from public.stores s where s.id = new.store_id;

  v_brand_active := new.brand_id is null
    or exists (select 1 from public.brands b where b.id = new.brand_id and b.is_active);

  if new.status = 'active' and new.published_at is null then
    new.published_at := pg_catalog.now();
  end if;

  -- The offer always comes from the variants, so no direct write can list a product that cannot
  -- be bought: the best active variant, in stock first, then cheapest.
  select v.price_minor, v.compare_at_minor into new.price_minor, new.compare_at_minor
  from public.product_variants v
  where v.product_id = new.id and v.is_active
  order by (v.stock_on_hand > 0) desc, v.price_minor, v.position, v.id
  limit 1;
  new.in_stock := exists (
    select 1 from public.product_variants v
    where v.product_id = new.id and v.is_active and v.stock_on_hand > 0
  );

  new.category_path := coalesce(v_path, '{}');
  new.is_listed := new.status = 'active'
    and new.deleted_at is null
    and new.published_at is not null
    and new.price_minor is not null
    and coalesce(v_category_chain_active, false)
    and coalesce(v_store_active, false)
    and v_brand_active;
  return new;
end;
$$;

create trigger products_before_write
  before insert or update on public.products
  for each row execute function private.products_before_write();

-- Re-derives the product's offer and listing (products_before_write computes both).
create function private.refresh_product_offer(p_product_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.products p set price_minor = p.price_minor where p.id = p_product_id;
$$;

create function private.product_variants_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_option_count integer;
begin
  select cardinality(p.option_names) into v_option_count
  from public.products p where p.id = new.product_id;

  if cardinality(new.option_values) is distinct from v_option_count then
    raise exception 'a variant needs exactly one value per product option' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(new.option_values) o where o is null or btrim(o) = '' or char_length(o) > 60) then
    raise exception 'variant option values must be 1 to 60 characters' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger product_variants_before_write
  before insert or update of product_id, option_values on public.product_variants
  for each row execute function private.product_variants_before_write();

create function private.product_variants_after_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform private.refresh_product_offer(old.product_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and (tg_op = 'INSERT' or new.product_id <> old.product_id) then
    perform private.refresh_product_offer(new.product_id);
  end if;
  return null;
end;
$$;

create trigger product_variants_after_write
  after insert or update or delete on public.product_variants
  for each row execute function private.product_variants_after_write();

-- A change upstream re-derives `is_listed` on the affected products (the before trigger does it).
create function private.relist_products_after_store_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products set is_listed = is_listed where store_id = new.id;
  return null;
end;
$$;

create trigger stores_relist_products
  after update of status on public.stores
  for each row when (old.status is distinct from new.status)
  execute function private.relist_products_after_store_change();

create function private.relist_products_after_brand_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products set is_listed = is_listed where brand_id = new.id;
  return null;
end;
$$;

create trigger brands_relist_products
  after update of is_active on public.brands
  for each row when (old.is_active is distinct from new.is_active)
  execute function private.relist_products_after_brand_change();

create function private.relist_products_after_category_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products
  set is_listed = is_listed
  where category_id = new.id or category_path @> array[new.id];
  return null;
end;
$$;

-- No column list: `path` and `chain_active` change inside categories_before_write, and `update of`
-- only sees the SET list.
create trigger categories_relist_products
  after update on public.categories
  for each row when (old.chain_active is distinct from new.chain_active or old.path is distinct from new.path)
  execute function private.relist_products_after_category_change();

create function private.product_specs_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type public.spec_data_type;
begin
  select a.data_type into v_type from public.spec_attributes a where a.id = new.attribute_id;
  if (v_type = 'text' and new.value_text is null)
    or (v_type = 'number' and new.value_number is null)
    or (v_type = 'boolean' and new.value_bool is null)
  then
    raise exception 'spec value does not match the attribute type %', v_type using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger product_specs_before_write
  before insert or update on public.product_specs
  for each row execute function private.product_specs_before_write();

revoke all on function
  private.categories_before_write(),
  private.propagate_category_chain(),
  private.products_before_write(),
  private.refresh_product_offer(uuid),
  private.product_variants_before_write(),
  private.product_variants_after_write(),
  private.relist_products_after_store_change(),
  private.relist_products_after_brand_change(),
  private.relist_products_after_category_change(),
  private.product_specs_before_write()
from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Privileges and Row Level Security: read-only, listed rows only.
-- -----------------------------------------------------------------------------
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;
alter table public.spec_attributes enable row level security;
alter table public.category_spec_attributes enable row level security;
alter table public.product_specs enable row level security;

revoke all on table
  public.categories, public.brands, public.products, public.product_variants,
  public.product_images, public.spec_attributes, public.category_spec_attributes,
  public.product_specs
from anon, authenticated;

grant select (id, parent_id, slug, name, icon_key, position, depth, path)
  on table public.categories to anon, authenticated;
grant select (id, slug, name, logo_key)
  on table public.brands to anon, authenticated;
-- Every product column is public information once a row is listed.
grant select on table public.products to anon, authenticated;
-- `stock_on_hand` is deliberately absent: competitors must not read inventory.
grant select (
  id, product_id, sku, option_values, price_minor, compare_at_minor, currency,
  max_per_order, position, is_active, availability, low_stock_count, purchasable_max
) on table public.product_variants to anon, authenticated;
grant select (id, product_id, variant_id, storage_key, position, width, height, alt_text, placeholder_color)
  on table public.product_images to anon, authenticated;
grant select (id, key, label, data_type, unit, group_key, is_filterable, is_comparable)
  on table public.spec_attributes to anon, authenticated;
grant select (category_id, attribute_id, position, is_required)
  on table public.category_spec_attributes to anon, authenticated;
grant select (id, product_id, attribute_id, value_text, value_number, value_bool, position)
  on table public.product_specs to anon, authenticated;

create policy "categories: anyone can read active categories"
  on public.categories for select to anon, authenticated
  using (chain_active);

create policy "brands: anyone can read active brands"
  on public.brands for select to anon, authenticated
  using (is_active);

create policy "products: anyone can read listed products"
  on public.products for select to anon, authenticated
  using (is_listed);

-- The product subqueries run under the products policy, so they see listed products only.
create policy "product_variants: anyone can read active variants of listed products"
  on public.product_variants for select to anon, authenticated
  using (is_active and exists (select 1 from public.products p where p.id = product_id));

-- An image tied to a variant shows only while that variant is visible (active).
create policy "product_images: anyone can read images of listed products"
  on public.product_images for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = product_id)
    and (variant_id is null or exists (select 1 from public.product_variants v where v.id = variant_id))
  );

create policy "spec_attributes: anyone can read active attributes"
  on public.spec_attributes for select to anon, authenticated
  using (is_active);

create policy "category_spec_attributes: anyone can read templates of active categories"
  on public.category_spec_attributes for select to anon, authenticated
  using (exists (select 1 from public.categories c where c.id = category_id));

create policy "product_specs: anyone can read specs of listed products"
  on public.product_specs for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id));

-- -----------------------------------------------------------------------------
-- Pagination helpers (ADR-030). Pure functions; client roles may execute them so that
-- invoker-rights catalog functions can call them.
-- -----------------------------------------------------------------------------
grant usage on schema private to anon, authenticated;

create function private.encode_page_cursor(p_sort text, p_key text, p_id uuid)
returns text
language sql
immutable
set search_path = ''
as $$
  -- base64url without padding or line breaks, so it travels safely as a parameter.
  select pg_catalog.translate(
    pg_catalog.encode(
      pg_catalog.convert_to(
        pg_catalog.jsonb_build_object('v', 1, 's', p_sort, 'k', p_key, 'id', p_id)::text,
        'UTF8'
      ),
      'base64'
    ),
    E'+/=\n',
    '-_'
  );
$$;

-- Returns `{ k, id }` for a cursor issued for this sort, or raises EL100.
create function private.decode_page_cursor(p_cursor text, p_sort text)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_base64 text;
  v_cursor jsonb;
begin
  if p_cursor is null then
    return null;
  end if;
  if char_length(p_cursor) > 1024 or p_cursor !~ '^[A-Za-z0-9_-]+$' then
    raise exception 'invalid page cursor' using errcode = 'EL100';
  end if;

  v_base64 := pg_catalog.translate(p_cursor, '-_', '+/');
  v_base64 := v_base64 || pg_catalog.repeat('=', (4 - char_length(v_base64) % 4) % 4);
  begin
    v_cursor := pg_catalog.convert_from(pg_catalog.decode(v_base64, 'base64'), 'UTF8')::jsonb;
    perform (v_cursor ->> 'id')::uuid;
  exception when others then
    raise exception 'invalid page cursor' using errcode = 'EL100';
  end;

  if pg_catalog.jsonb_typeof(v_cursor) is distinct from 'object'
    or v_cursor ->> 'v' is distinct from '1'
    or v_cursor ->> 's' is distinct from p_sort
    or v_cursor ->> 'k' is null
    or v_cursor ->> 'id' is null
  then
    raise exception 'invalid page cursor' using errcode = 'EL100';
  end if;
  return pg_catalog.jsonb_build_object('k', v_cursor ->> 'k', 'id', v_cursor ->> 'id');
end;
$$;

-- -----------------------------------------------------------------------------
-- Product card: the one shape every product list returns.
-- -----------------------------------------------------------------------------
create function private.product_card(p public.products)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id', p.id,
    'slug', p.slug,
    'title', p.title,
    'brand', (select b.name from public.brands b where b.id = p.brand_id),
    'price_minor', p.price_minor,
    'compare_at_minor', p.compare_at_minor,
    'currency', p.currency,
    'in_stock', p.in_stock,
    'rating_avg', p.rating_avg,
    'rating_count', p.rating_count,
    'condition', p.condition,
    'condition_grade', p.condition_grade,
    'warranty_type', p.warranty_type,
    'warranty_months', p.warranty_months,
    'pta_status', p.pta_status,
    'image', (
      select pg_catalog.jsonb_build_object(
        'storage_key', i.storage_key,
        'width', i.width,
        'height', i.height,
        'alt_text', i.alt_text,
        'placeholder_color', i.placeholder_color
      )
      from public.product_images i
      -- Explicit because place_order builds cards with definer rights.
      where i.product_id = p.id
        and (i.variant_id is null or exists (
          select 1 from public.product_variants v where v.id = i.variant_id and v.is_active
        ))
      order by i.position
      limit 1
    )
  );
$$;

revoke all on function
  private.encode_page_cursor(text, text, uuid),
  private.decode_page_cursor(text, text),
  private.product_card(public.products)
from public;
grant execute on function
  private.encode_page_cursor(text, text, uuid),
  private.decode_page_cursor(text, text),
  private.product_card(public.products)
to anon, authenticated;

-- -----------------------------------------------------------------------------
-- list_products: filtered, sorted, keyset-paginated product cards.
-- -----------------------------------------------------------------------------
create function public.list_products(
  p_category_slug text default null,
  p_brand_slugs text[] default null,
  p_min_price_minor bigint default null,
  p_max_price_minor bigint default null,
  p_in_stock_only boolean default false,
  p_conditions public.product_condition[] default null,
  p_warranty_types public.warranty_type[] default null,
  p_pta_approved_only boolean default false,
  p_min_rating numeric default null,
  p_specs jsonb default null,
  p_sort text default 'popular',
  p_cursor text default null,
  p_limit integer default 20
)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
-- A generic plan cannot fold the sort and keyset CASEs, so it scans and sorts every listed row;
-- a custom plan folds them for the requested sort and walks its partial index (ADR-030).
set plan_cache_mode = force_custom_plan
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_category_id uuid;
  v_cursor jsonb;
  v_key_int integer;
  v_key_bigint bigint;
  v_key_numeric numeric;
  v_key_timestamp timestamptz;
  v_key_id uuid;
  v_items jsonb := '[]'::jsonb;
  v_count integer := 0;
  v_has_more boolean := false;
  v_last public.products;
  r public.products;
begin
  if p_sort is null or p_sort not in ('popular', 'newest', 'price_asc', 'price_desc', 'rating') then
    raise exception 'unknown sort' using errcode = '22023';
  end if;
  -- Every client value is bounded before it is compared or cast.
  if coalesce(cardinality(p_brand_slugs), 0) > 20
    or exists (select 1 from pg_catalog.unnest(p_brand_slugs) b(slug) where char_length(b.slug) > 60)
    or coalesce(cardinality(p_conditions), 0) > 4
    or coalesce(cardinality(p_warranty_types), 0) > 4
    or (p_min_price_minor is not null and p_min_price_minor < 0)
    or (p_max_price_minor is not null and p_max_price_minor < 0)
    or (p_min_rating is not null and (p_min_rating < 0 or p_min_rating > 5))
  then
    raise exception 'invalid filter' using errcode = '22023';
  end if;
  if p_specs is not null and (
    pg_catalog.jsonb_typeof(p_specs) <> 'object'
    or (select count(*) from pg_catalog.jsonb_object_keys(p_specs)) > 10
    or exists (
      select 1 from pg_catalog.jsonb_each(p_specs) f
      where char_length(f.key) > 40
        or case
          when pg_catalog.jsonb_typeof(f.value) <> 'array' then true
          else pg_catalog.jsonb_array_length(f.value) not between 1 and 20
            or exists (
              select 1 from pg_catalog.jsonb_array_elements(f.value) v
              where pg_catalog.jsonb_typeof(v) not in ('string', 'number', 'boolean')
                or char_length(v #>> '{}') > 200
            )
        end
    )
  ) then
    raise exception 'invalid spec filter' using errcode = '22023';
  end if;

  if p_category_slug is not null then
    select c.id into v_category_id from public.categories c where c.slug = p_category_slug;
    if v_category_id is null then
      return pg_catalog.jsonb_build_object('items', '[]'::jsonb, 'next_cursor', null);
    end if;
  end if;

  v_cursor := private.decode_page_cursor(p_cursor, p_sort);
  if v_cursor is not null then
    begin
      v_key_id := (v_cursor ->> 'id')::uuid;
      case p_sort
        when 'popular' then v_key_int := (v_cursor ->> 'k')::integer;
        when 'newest' then v_key_timestamp := (v_cursor ->> 'k')::timestamptz;
        when 'rating' then v_key_numeric := (v_cursor ->> 'k')::numeric;
        else v_key_bigint := (v_cursor ->> 'k')::bigint;
      end case;
    exception when others then
      raise exception 'invalid page cursor' using errcode = 'EL100';
    end;
  end if;

  for r in
    select p.*
    from public.products p
    where p.is_listed
      and (v_category_id is null or p.category_path @> array[v_category_id])
      and (p_brand_slugs is null
        or p.brand_id in (select b.id from public.brands b where b.slug = any (p_brand_slugs)))
      and (p_min_price_minor is null or p.price_minor >= p_min_price_minor)
      and (p_max_price_minor is null or p.price_minor <= p_max_price_minor)
      and (not coalesce(p_in_stock_only, false) or p.in_stock)
      and (p_conditions is null or p.condition = any (p_conditions))
      and (p_warranty_types is null or p.warranty_type = any (p_warranty_types))
      and (not coalesce(p_pta_approved_only, false) or p.pta_status = 'approved')
      and (p_min_rating is null or p.rating_avg >= p_min_rating)
      -- Every requested attribute must match at least one of its requested values.
      and (p_specs is null or not exists (
        select 1
        from pg_catalog.jsonb_each(p_specs) f
        where not exists (
          select 1
          from public.product_specs ps
          join public.spec_attributes a on a.id = ps.attribute_id
          cross join pg_catalog.jsonb_array_elements_text(f.value) wanted(value)
          where ps.product_id = p.id
            and a.key = f.key
            and (
              ps.value_text = wanted.value
              or (wanted.value ~ '^-?[0-9]+(\.[0-9]+)?$' and ps.value_number = wanted.value::numeric)
              or (wanted.value in ('true', 'false') and ps.value_bool = wanted.value::boolean)
            )
        )
      ))
      and (v_cursor is null or case p_sort
        when 'popular' then (p.sold_count, p.id) < (v_key_int, v_key_id)
        when 'newest' then (p.published_at, p.id) < (v_key_timestamp, v_key_id)
        when 'rating' then (p.rating_avg, p.id) < (v_key_numeric, v_key_id)
        when 'price_asc' then (p.price_minor, p.id) > (v_key_bigint, v_key_id)
        else (p.price_minor, p.id) < (v_key_bigint, v_key_id)
      end)
    order by
      case when p_sort = 'popular' then p.sold_count end desc,
      case when p_sort = 'newest' then p.published_at end desc,
      case when p_sort = 'rating' then p.rating_avg end desc,
      case when p_sort = 'price_asc' then p.price_minor end asc,
      case when p_sort = 'price_desc' then p.price_minor end desc,
      case when p_sort = 'price_asc' then p.id end asc,
      case when p_sort <> 'price_asc' then p.id end desc
    limit v_limit + 1
  loop
    v_count := v_count + 1;
    if v_count > v_limit then
      v_has_more := true;
      exit;
    end if;
    v_items := v_items || pg_catalog.jsonb_build_array(private.product_card(r));
    v_last := r;
  end loop;

  return pg_catalog.jsonb_build_object(
    'items', v_items,
    'next_cursor', case when v_has_more then private.encode_page_cursor(
      p_sort,
      case p_sort
        when 'popular' then v_last.sold_count::text
        when 'newest' then v_last.published_at::text
        when 'rating' then v_last.rating_avg::text
        else v_last.price_minor::text
      end,
      v_last.id
    ) end
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- catalog_home: the data-driven rails on the home screen.
-- -----------------------------------------------------------------------------
create function public.catalog_home()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'popular', coalesce((
      select pg_catalog.jsonb_agg(private.product_card(p) order by p.sold_count desc, p.id desc)
      from (
        select * from public.products
        where is_listed and in_stock
        order by sold_count desc, id desc
        limit 10
      ) p
    ), '[]'::jsonb),
    'deals', coalesce((
      select pg_catalog.jsonb_agg(private.product_card(d.product) order by d.saving desc, (d.product).id desc)
      from (
        select x as product, (x.compare_at_minor - x.price_minor)::numeric / x.compare_at_minor as saving
        from public.products x
        where x.is_listed and x.in_stock and x.compare_at_minor is not null
        order by saving desc, x.id desc
        limit 10
      ) d
    ), '[]'::jsonb),
    'new_arrivals', coalesce((
      select pg_catalog.jsonb_agg(private.product_card(p) order by p.published_at desc, p.id desc)
      from (
        select * from public.products
        where is_listed and in_stock
        order by published_at desc, id desc
        limit 10
      ) p
    ), '[]'::jsonb)
  );
$$;

-- -----------------------------------------------------------------------------
-- catalog_facets: filter options for a category (brands, price range, filterable specs).
-- -----------------------------------------------------------------------------
create function public.catalog_facets(p_category_slug text default null)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with scope as (
    select c.id from public.categories c where c.slug = p_category_slug
  ),
  listed as (
    select p.id, p.brand_id, p.price_minor
    from public.products p
    where p.is_listed
      and (p_category_slug is null or p.category_path @> array[(select id from scope)])
  ),
  spec_values as (
    select
      a.key, a.label, a.unit, a.data_type,
      coalesce(ps.value_text, ps.value_number::text, ps.value_bool::text) as value,
      ps.value_number,
      count(distinct ps.product_id) as product_count
    from public.product_specs ps
    join listed l on l.id = ps.product_id
    join public.spec_attributes a on a.id = ps.attribute_id and a.is_filterable
    where p_category_slug is null or exists (
      -- The attribute belongs to the category's template or to one of its ancestors'.
      select 1
      from public.category_spec_attributes csa
      join public.categories pc on pc.id = (select id from scope)
      where csa.attribute_id = a.id
        and csa.category_id = any (pc.path)
    )
    group by a.key, a.label, a.unit, a.data_type, value, ps.value_number
  )
  select pg_catalog.jsonb_build_object(
    'product_count', (select count(*) from listed),
    'price', (
      select pg_catalog.jsonb_build_object('min_minor', min(price_minor), 'max_minor', max(price_minor))
      from listed
    ),
    'brands', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object('slug', b.slug, 'name', b.name, 'count', x.product_count)
        order by x.product_count desc, b.name
      )
      from (select brand_id, count(*) as product_count from listed where brand_id is not null group by brand_id) x
      join public.brands b on b.id = x.brand_id
    ), '[]'::jsonb),
    'specs', coalesce((
      select pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'key', s.key, 'label', s.label, 'unit', s.unit, 'data_type', s.data_type, 'values', s.value_list
        )
        order by s.label
      )
      from (
        select key, label, unit, data_type,
          pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object('value', value, 'count', product_count)
            order by value_number nulls last, value
          ) as value_list
        from spec_values
        group by key, label, unit, data_type
      ) s
    ), '[]'::jsonb)
  );
$$;

revoke all on function
  public.list_products(text, text[], bigint, bigint, boolean, public.product_condition[], public.warranty_type[], boolean, numeric, jsonb, text, text, integer),
  public.catalog_home(),
  public.catalog_facets(text)
from public;
grant execute on function
  public.list_products(text, text[], bigint, bigint, boolean, public.product_condition[], public.warranty_type[], boolean, numeric, jsonb, text, text, integer),
  public.catalog_home(),
  public.catalog_facets(text)
to anon, authenticated;

-- -----------------------------------------------------------------------------
-- Storage: product images. Public read by URL (no listing policy); no client writes yet.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
-- Updated too, so a bucket that already exists (created by hand or by config.toml) matches.
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
