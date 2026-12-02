-- =============================================================================
-- Electra Marketplace: product search
--
-- Full-text search over listed products, typo correction and suggestions (plan B → Search,
-- ADR-034), and the listing functions it serves. Search is not a second listing pipeline:
-- `list_products` and `catalog_facets` take an optional query, so results use the same filters,
-- pagination contract (ADR-030) and app code as categories.
--
--   * `products.search_document` (trigger-maintained, `simple` config + unaccent, no stemming so
--     model names such as "a56" or "rtx 4050" stay intact): A title, B brand, C category names,
--     D spec values. Hyphens and slashes separate words ("rtx-4050" is "rtx 4050").
--   * `private.search_words`: every word of every listed product with a document count. It powers
--     typo correction and holds nothing a client cannot already read from listed products.
--   * Query text is split by the same parser as the documents, into at most 8 tokens of ASCII
--     letters and digits with inner dots ("6.1"), from its first 100 characters. Tokens become
--     quoted lexemes, so no client text is ever parsed as query syntax.
-- =============================================================================

create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- -----------------------------------------------------------------------------
-- Search document on products
-- -----------------------------------------------------------------------------
alter table public.products add column search_document tsvector not null default ''::tsvector;

-- Whole-row reads in the catalog functions need every column; the document holds only public text.
grant select (search_document) on table public.products to anon, authenticated;

create index products_listed_search_idx on public.products using gin (search_document) where is_listed;

-- Documents and queries go through this before the parser, so both split text the same way.
create function private.search_text(p_text text)
returns text
language sql
stable
set search_path = ''
as $$
  select pg_catalog.translate(pg_catalog.lower(extensions.unaccent(p_text)), '-/', '  ');
$$;

create function private.product_search_document(p public.products)
returns tsvector
language sql
stable
security definer
set search_path = ''
as $$
  select
    pg_catalog.setweight(pg_catalog.to_tsvector('simple', private.search_text(p.title)), 'A')
    || pg_catalog.setweight(pg_catalog.to_tsvector('simple', coalesce((
      select private.search_text(b.name) from public.brands b where b.id = p.brand_id
    ), '')), 'B')
    || pg_catalog.setweight(pg_catalog.to_tsvector('simple', coalesce((
      select private.search_text(pg_catalog.string_agg(c.name, ' '))
      from public.categories c
      where c.id = any (p.category_path)
    ), '')), 'C')
    -- Numbers are indexed with and without their unit ("8 gb" and "8gb"); booleans are not words.
    || pg_catalog.setweight(pg_catalog.to_tsvector('simple', coalesce((
      select private.search_text(pg_catalog.string_agg(
        coalesce(
          ps.value_text,
          ps.value_number::text || ' ' || coalesce(a.unit, '') || ' ' || ps.value_number::text || coalesce(a.unit, '')
        ),
        ' '
      ))
      from public.product_specs ps
      join public.spec_attributes a on a.id = ps.attribute_id
      where ps.product_id = p.id and ps.value_bool is null and a.is_active
    ), '')), 'D');
$$;

create function private.products_set_search_document()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.search_document := private.product_search_document(new);
  return new;
end;
$$;

-- Runs after `products_before_write` (triggers fire in name order), so `category_path` is current.
-- Upstream changes (brand or category names, specs) re-derive it by setting the column to null.
create trigger products_search_document
  before insert or update of title, brand_id, category_id, category_path, search_document
  on public.products
  for each row execute function private.products_set_search_document();

-- -----------------------------------------------------------------------------
-- Lexicon of listed words, for typo correction
-- -----------------------------------------------------------------------------
create table private.search_words (
  -- "C" collation so prefix lookups (`like 'gal%'`) use the primary key index.
  word text collate "C" primary key,
  -- 0 only inside the writing transaction, which deletes the row before it commits.
  doc_count integer not null check (doc_count >= 0)
);

create index search_words_trgm_idx on private.search_words using gin (word extensions.gin_trgm_ops);

alter table private.search_words enable row level security;
revoke all on table private.search_words from public, anon, authenticated;

-- Keeps the lexicon equal to the words of listed products: a product contributes its words while
-- it is listed, so a hidden product's model name can never be offered as a correction.
-- Statement-level: the net change per word over the whole statement is applied one word at a time
-- in word order, so concurrent statements lock shared words in the same order and queue instead of
-- deadlocking, and each builds on the count the previous one committed.
create function private.products_sync_search_words()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_added text[] := '{}';
  v_removed text[] := '{}';
  v_change record;
  v_left integer;
begin
  if tg_op in ('INSERT', 'UPDATE') then
    v_added := array(
      select w.word
      from new_rows r, unnest(pg_catalog.tsvector_to_array(r.search_document)) w(word)
      where r.is_listed
    );
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    v_removed := array(
      select w.word
      from old_rows r, unnest(pg_catalog.tsvector_to_array(r.search_document)) w(word)
      where r.is_listed
    );
  end if;

  for v_change in
    select d.word, sum(d.delta)::integer as delta
    from (
      select a.word, 1 as delta from unnest(v_added) a(word)
      union all
      select r.word, -1 from unnest(v_removed) r(word)
    ) d
    group by d.word
    having sum(d.delta) <> 0
    order by d.word
  loop
    if v_change.delta > 0 then
      insert into private.search_words as w (word, doc_count)
      values (v_change.word, v_change.delta)
      on conflict (word) do update set doc_count = w.doc_count + excluded.doc_count;
    else
      update private.search_words w set doc_count = w.doc_count + v_change.delta
      where w.word = v_change.word
      returning w.doc_count into v_left;
      if v_left = 0 then
        delete from private.search_words w where w.word = v_change.word;
      end if;
    end if;
  end loop;
  return null;
end;
$$;

create trigger products_sync_search_words_insert
  after insert on public.products
  referencing new table as new_rows
  for each statement execute function private.products_sync_search_words();
create trigger products_sync_search_words_update
  after update on public.products
  referencing old table as old_rows new table as new_rows
  for each statement execute function private.products_sync_search_words();
create trigger products_sync_search_words_delete
  after delete on public.products
  referencing old table as old_rows
  for each statement execute function private.products_sync_search_words();

-- Upstream text changes: null the document so the products trigger recomputes it.
create function private.touch_search_after_brand_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products set search_document = null where brand_id = new.id;
  return null;
end;
$$;

create trigger brands_touch_search
  after update of name on public.brands
  for each row when (old.name is distinct from new.name)
  execute function private.touch_search_after_brand_change();

create function private.touch_search_after_category_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products set search_document = null where category_path @> array[new.id];
  return null;
end;
$$;

-- No column list, for the same reason as categories_relist_products.
create trigger categories_touch_search
  after update on public.categories
  for each row when (old.name is distinct from new.name or old.path is distinct from new.path)
  execute function private.touch_search_after_category_change();

create function private.touch_search_after_attribute_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.products p set search_document = null
  where exists (select 1 from public.product_specs ps where ps.product_id = p.id and ps.attribute_id = new.id);
  return null;
end;
$$;

-- Inactive attributes are left out of the document.
create trigger spec_attributes_touch_search
  after update of unit, is_active on public.spec_attributes
  for each row when (old.unit is distinct from new.unit or old.is_active is distinct from new.is_active)
  execute function private.touch_search_after_attribute_change();

-- Statement-level, so a bulk spec write recomputes each product once.
create function private.touch_search_after_spec_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.products set search_document = null where id in (select product_id from new_rows);
  elsif tg_op = 'DELETE' then
    update public.products set search_document = null where id in (select product_id from old_rows);
  else
    update public.products set search_document = null
    where id in (select product_id from new_rows union select product_id from old_rows);
  end if;
  return null;
end;
$$;

create trigger product_specs_touch_search_insert
  after insert on public.product_specs
  referencing new table as new_rows
  for each statement execute function private.touch_search_after_spec_change();
create trigger product_specs_touch_search_update
  after update on public.product_specs
  referencing old table as old_rows new table as new_rows
  for each statement execute function private.touch_search_after_spec_change();
create trigger product_specs_touch_search_delete
  after delete on public.product_specs
  referencing old table as old_rows
  for each statement execute function private.touch_search_after_spec_change();

revoke all on function
  private.search_text(text),
  private.product_search_document(public.products),
  private.products_set_search_document(),
  private.products_sync_search_words(),
  private.touch_search_after_brand_change(),
  private.touch_search_after_category_change(),
  private.touch_search_after_attribute_change(),
  private.touch_search_after_spec_change()
from public, anon, authenticated;

-- Backfill any existing rows (none in a fresh database; the seed runs after migrations).
update public.products set search_document = null;

-- -----------------------------------------------------------------------------
-- Query tokens: sanitised and (optionally) typo-corrected.
--
-- SECURITY DEFINER because it reads the private lexicon; it returns only words that listed
-- products contain. It is the only definer function `anon` may execute (ADR-029 extension,
-- ADR-034).
-- -----------------------------------------------------------------------------
create function private.search_query_tokens(p_query text, p_correct boolean)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tokens text[];
  v_out text[] := '{}';
  v_token text;
  v_match text;
  v_count integer;
begin
  -- The documents' parser, so "6.1" or "a56" is one token on both sides. Its other token kinds
  -- (emails, URLs, words outside ASCII) are dropped rather than split differently.
  select coalesce(array_agg(s.token order by s.ord), '{}')
  into v_tokens
  from (
    select t.token, t.ord
    from pg_catalog.ts_parse('default', private.search_text(pg_catalog.left(coalesce(p_query, ''), 100)))
      with ordinality t(tokid, token, ord)
    where t.token ~ '^[a-z0-9]+(\.[a-z0-9]+)*$'
    order by t.ord
    limit 8
  ) s;

  v_count := cardinality(v_tokens);
  for i in 1 .. v_count loop
    v_token := v_tokens[i];
    -- Only words are corrected: "a57" or "4050" is a different model, never a typo of a similar one.
    if not coalesce(p_correct, true)
      or char_length(v_token) < 3
      or v_token !~ '^[a-z]+$'
      or exists (select 1 from private.search_words w where w.word = v_token)
      -- The last token is still being typed: any word it starts counts as known.
      or (i = v_count and exists (select 1 from private.search_words w where w.word like v_token || '%'))
    then
      v_out := v_out || v_token;
      continue;
    end if;

    select w.word into v_match
    from private.search_words w
    where w.word operator(extensions.%) v_token and w.word ~ '^[a-z]+$'
    order by extensions.similarity(w.word, v_token) desc, w.doc_count desc, w.word
    limit 1;
    v_out := v_out || coalesce(v_match, v_token);
  end loop;
  return v_out;
end;
$$;

-- Tokens as a prefix-matching tsquery of quoted lexemes, never parsed as query text; null when
-- there are none. Anything but ASCII letters, digits and inner dots is dropped, whoever calls it.
create function private.search_tsquery(p_tokens text[])
returns tsquery
language sql
immutable
set search_path = ''
as $$
  select pg_catalog.string_agg(
    '''' || t.token || '''' || case when t.ord = cardinality(p_tokens) then ':*' else '' end,
    ' & ' order by t.ord
  )::tsquery
  from unnest(p_tokens) with ordinality t(token, ord)
  where t.token ~ '^[a-z0-9]+(\.[a-z0-9]+)*$';
$$;

revoke all on function
  private.search_query_tokens(text, boolean),
  private.search_tsquery(text[])
from public;
grant execute on function
  private.search_query_tokens(text, boolean),
  private.search_tsquery(text[])
to anon, authenticated;

-- -----------------------------------------------------------------------------
-- list_products: filtered, sorted, keyset-paginated product cards, optionally searched.
-- Relevance has no stable keyset (ranks change as data changes), so its cursor is an offset,
-- capped at 400 rows (plan B → Pagination).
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
  p_query text default null,
  p_correct boolean default true,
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
  c_max_relevance_rows constant integer := 400;
  -- Ranking reads every document it ranks, so relevance ranks only the most popular matches.
  c_max_relevance_candidates constant integer := 1000;
  c_empty constant jsonb := pg_catalog.jsonb_build_object('items', '[]'::jsonb, 'next_cursor', null);
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_category_id uuid;
  v_tsquery tsquery;
  v_cursor jsonb;
  v_key_int integer;
  v_key_bigint bigint;
  v_key_numeric numeric;
  v_key_timestamp timestamptz;
  v_key_id uuid;
  v_offset integer := 0;
  -- The keyset order walked below: relevance collects its candidates in popular order.
  v_sort text := p_sort;
  v_ids uuid[];
  v_has_more boolean;
  v_last public.products;
begin
  if p_sort is null or p_sort not in ('relevance', 'popular', 'newest', 'price_asc', 'price_desc', 'rating') then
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
    or char_length(p_query) > 200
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

  if p_query is not null then
    v_tsquery := private.search_tsquery(private.search_query_tokens(p_query, p_correct));
    -- Text with no searchable characters matches nothing (not everything).
    if v_tsquery is null then
      return c_empty;
    end if;
  elsif p_sort = 'relevance' then
    raise exception 'relevance needs a query' using errcode = '22023';
  end if;

  if p_category_slug is not null then
    select c.id into v_category_id from public.categories c where c.slug = p_category_slug;
    if v_category_id is null then
      return c_empty;
    end if;
  end if;

  v_cursor := private.decode_page_cursor(p_cursor, p_sort);
  if v_cursor is not null then
    begin
      v_key_id := (v_cursor ->> 'id')::uuid;
      case p_sort
        when 'relevance' then v_offset := (v_cursor ->> 'k')::integer;
        when 'popular' then v_key_int := (v_cursor ->> 'k')::integer;
        when 'newest' then v_key_timestamp := (v_cursor ->> 'k')::timestamptz;
        when 'rating' then v_key_numeric := (v_cursor ->> 'k')::numeric;
        else v_key_bigint := (v_cursor ->> 'k')::bigint;
      end case;
    exception when others then
      raise exception 'invalid page cursor' using errcode = 'EL100';
    end;
    if v_offset not between 0 and c_max_relevance_rows then
      raise exception 'invalid page cursor' using errcode = 'EL100';
    end if;
  end if;

  if p_sort = 'relevance' then
    v_limit := least(v_limit, c_max_relevance_rows - v_offset);
    if v_limit <= 0 then
      return c_empty;
    end if;
    v_sort := 'popular';
    -- A relevance cursor holds only the offset, applied when ranking.
    v_cursor := null;
  end if;

  v_ids := array(
    select p.id
    from public.products p
    where p.is_listed
      and (v_tsquery is null or p.search_document @@ v_tsquery)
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
      and (v_cursor is null or case v_sort
        when 'popular' then (p.sold_count, p.id) < (v_key_int, v_key_id)
        when 'newest' then (p.published_at, p.id) < (v_key_timestamp, v_key_id)
        when 'rating' then (p.rating_avg, p.id) < (v_key_numeric, v_key_id)
        when 'price_asc' then (p.price_minor, p.id) > (v_key_bigint, v_key_id)
        else (p.price_minor, p.id) < (v_key_bigint, v_key_id)
      end)
    order by
      case when v_sort = 'popular' then p.sold_count end desc,
      case when v_sort = 'newest' then p.published_at end desc,
      case when v_sort = 'rating' then p.rating_avg end desc,
      case when v_sort = 'price_asc' then p.price_minor end asc,
      case when v_sort = 'price_desc' then p.price_minor end desc,
      case when v_sort = 'price_asc' then p.id end asc,
      case when v_sort <> 'price_asc' then p.id end desc
    limit case when p_sort = 'relevance' then c_max_relevance_candidates else v_limit + 1 end
  );

  if p_sort = 'relevance' then
    v_ids := array(
      select p.id
      from public.products p
      where p.id = any (v_ids)
      order by pg_catalog.ts_rank_cd(p.search_document, v_tsquery) desc, p.sold_count desc, p.id desc
      limit v_limit + 1
      offset v_offset
    );
  end if;

  v_has_more := cardinality(v_ids) > v_limit
    and not (p_sort = 'relevance' and v_offset + v_limit >= c_max_relevance_rows);
  v_ids := v_ids[1:v_limit];
  if v_has_more then
    select * into v_last from public.products p where p.id = v_ids[v_limit];
  end if;

  return pg_catalog.jsonb_build_object(
    'items', coalesce((
      select pg_catalog.jsonb_agg(private.product_card(p) order by u.ord)
      from pg_catalog.unnest(v_ids) with ordinality u(id, ord)
      join public.products p on p.id = u.id
    ), '[]'::jsonb),
    'next_cursor', case when v_has_more then private.encode_page_cursor(
      p_sort,
      case p_sort
        when 'relevance' then (v_offset + v_limit)::text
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
-- catalog_facets: filter options (brands, price range, filterable specs) over the scope
-- `list_products` searches. Without a category or a query there are no spec facets: they would
-- aggregate every spec value of the whole catalog on each call.
-- -----------------------------------------------------------------------------
create function public.catalog_facets(
  p_category_slug text default null,
  p_query text default null,
  p_correct boolean default true
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  with scope as (
    select c.id from public.categories c where c.slug = p_category_slug
  ),
  search as (
    select private.search_tsquery(private.search_query_tokens(pg_catalog.left(p_query, 200), p_correct)) as q
    where p_query is not null
  ),
  listed as (
    select p.id, p.brand_id, p.price_minor
    from public.products p
    where p.is_listed
      and (p_category_slug is null or p.category_path @> array[(select id from scope)])
      and (p_query is null or p.search_document @@ (select q from search))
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
    where (p_category_slug is not null or p_query is not null)
      and (p_category_slug is null or exists (
        -- The attribute belongs to the category's template or to one of its ancestors'.
        select 1
        from public.category_spec_attributes csa
        join public.categories pc on pc.id = (select id from scope)
        where csa.attribute_id = a.id
          and csa.category_id = any (pc.path)
      ))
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

-- -----------------------------------------------------------------------------
-- correct_search_query: what `list_products` actually searched for, when typo correction changed
-- the buyer's words; null when nothing changed. Backs "Showing results for … / Search instead".
-- -----------------------------------------------------------------------------
create function public.correct_search_query(p_query text)
returns text
language sql
stable
security invoker
set search_path = ''
as $$
  select case when corrected is distinct from original then pg_catalog.array_to_string(corrected, ' ') end
  from (
    select
      private.search_query_tokens(pg_catalog.left(p_query, 200), false) as original,
      private.search_query_tokens(pg_catalog.left(p_query, 200), true) as corrected
  ) t;
$$;

-- -----------------------------------------------------------------------------
-- search_suggestions: as-you-type completions (distinct product titles), the category with the
-- most matches (a scoped suggestion) and the top product cards, all drawn from the 200 most
-- popular matches so that a short query never ranks the whole catalog.
-- -----------------------------------------------------------------------------
create function public.search_suggestions(p_query text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  c_max_candidates constant integer := 200;
  c_none constant jsonb := pg_catalog.jsonb_build_object('queries', '[]'::jsonb, 'category', null, 'products', '[]'::jsonb);
  v_tokens text[];
  v_tsquery tsquery;
begin
  if p_query is null or char_length(p_query) > 200 then
    return c_none;
  end if;
  v_tokens := private.search_query_tokens(p_query, true);
  -- One letter matches half the catalog; wait for the second.
  if pg_catalog.char_length(pg_catalog.array_to_string(v_tokens, '')) < 2 then
    return c_none;
  end if;
  v_tsquery := private.search_tsquery(v_tokens);

  return (
    with candidates as (
      select p
      from public.products p
      where p.is_listed and p.search_document @@ v_tsquery
      order by p.sold_count desc, p.id desc
      limit c_max_candidates
    ),
    matches as (
      select
        c.p as product, (c.p).id, (c.p).title, (c.p).category_id, (c.p).sold_count,
        pg_catalog.ts_rank_cd((c.p).search_document, v_tsquery) as rank
      from candidates c
    )
    select pg_catalog.jsonb_build_object(
      'queries', coalesce((
        select pg_catalog.jsonb_agg(t.title order by t.rank desc, t.sold_count desc, t.title)
        from (
          select d.title, d.rank, d.sold_count
          from (
            select distinct on (pg_catalog.lower(m.title)) m.title, m.rank, m.sold_count
            from matches m
            order by pg_catalog.lower(m.title), m.rank desc, m.sold_count desc
          ) d
          order by d.rank desc, d.sold_count desc, d.title
          limit 6
        ) t
      ), '[]'::jsonb),
      'category', (
        select pg_catalog.jsonb_build_object('slug', c.slug, 'name', c.name)
        from matches m
        join public.categories c on c.id = m.category_id
        group by c.id, c.slug, c.name
        order by count(*) desc, c.name
        limit 1
      ),
      'products', coalesce((
        select pg_catalog.jsonb_agg(private.product_card(x.product) order by x.rank desc, x.sold_count desc, x.id desc)
        from (
          select m.product, m.rank, m.sold_count, m.id
          from matches m
          order by m.rank desc, m.sold_count desc, m.id desc
          limit 3
        ) x
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function
  public.list_products(text, text[], bigint, bigint, boolean, public.product_condition[], public.warranty_type[], boolean, numeric, jsonb, text, boolean, text, text, integer),
  public.catalog_facets(text, text, boolean),
  public.correct_search_query(text),
  public.search_suggestions(text)
from public;
grant execute on function
  public.list_products(text, text[], bigint, bigint, boolean, public.product_condition[], public.warranty_type[], boolean, numeric, jsonb, text, boolean, text, text, integer),
  public.catalog_facets(text, text, boolean),
  public.correct_search_query(text),
  public.search_suggestions(text)
to anon, authenticated;
