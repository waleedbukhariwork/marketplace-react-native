// Builds supabase/seed.sql from scripts/seed/catalog.json. Deterministic: the same input always
// produces byte-identical SQL (seeded PRNG, name-derived UUIDs, fixed timestamps).
// LOCAL DEVELOPMENT ONLY. Production catalog data never comes from this file.
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const catalog = JSON.parse(readFileSync(join(ROOT, 'scripts/seed/catalog.json'), 'utf8'))
const OUT = join(ROOT, 'supabase/seed.sql')

const SEED = 20261202
const PUBLISHED_BEFORE = Date.parse('2026-11-30T12:00:00Z')
const PUBLISH_WINDOW_MINUTES = 60 * 24 * 60
const IMAGE_SIZE = 1280
// Leaf categories that get second-hand listings (refurbished, open box).
const SECOND_HAND = new Set(['smartphones', 'tablets', 'everyday-laptops', 'gaming-laptops'])
const PHONES = new Set(['smartphones', 'feature-phones'])

// mulberry32: tiny, fast, deterministic.
function prng(seed) {
	let state = seed >>> 0
	return () => {
		state = (state + 0x6d2b79f5) >>> 0
		let t = state
		t = Math.imul(t ^ (t >>> 15), t | 1)
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296
	}
}
const random = prng(SEED)
const between = (min, max) => min + random() * (max - min)
const integer = (min, max) => Math.floor(between(min, max + 1))
const chance = (p) => random() < p
const pick = (list) => list[Math.floor(random() * list.length)]
// Fisher–Yates with the seeded PRNG; a sort-based shuffle would depend on the engine's sort.
function shuffled(list) {
	const copy = [...list]
	for (let i = copy.length - 1; i > 0; i -= 1) {
		const j = Math.floor(random() * (i + 1))
		;[copy[i], copy[j]] = [copy[j], copy[i]]
	}
	return copy
}

/** RFC 4122 version-5-style UUID derived from a stable name. */
function uuidFor(name) {
	const hex = createHash('sha1').update(`electra-seed:${name}`).digest('hex')
	const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)
	return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

const slugify = (text) =>
	text
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')

const sql = (value) => {
	if (value === null || value === undefined) return 'null'
	if (typeof value === 'number') return String(value)
	if (typeof value === 'boolean') return value ? 'true' : 'false'
	return `'${String(value).replaceAll("'", "''")}'`
}
const textArray = (values) =>
	values.length === 0 ? "'{}'::text[]" : `array[${values.map(sql).join(', ')}]::text[]`

/** Rounds a rupee price to a retail ending (…,999) and converts to minor units. */
const retailMinor = (rupees) => (Math.max(1, Math.round(rupees / 100)) * 100 - 1) * 100

const statements = []
const insert = (table, columns, rows, conflict = 'do nothing') => {
	for (let i = 0; i < rows.length; i += 250) {
		const chunk = rows.slice(i, i + 250)
		statements.push(
			`insert into ${table} (${columns.join(', ')}) values\n${chunk
				.map((row) => `  (${row.join(', ')})`)
				.join(',\n')}\non conflict ${conflict};`,
		)
	}
}

// --- Spec attributes, brands, categories -------------------------------------------------
const attributeId = (key) => uuidFor(`attribute:${key}`)
const attributeType = new Map(catalog.specAttributes.map(([key, , type]) => [key, type]))
insert(
	'public.spec_attributes',
	['id', 'key', 'label', 'data_type', 'unit', 'is_filterable', 'group_key'],
	catalog.specAttributes.map(([key, label, type, unit, filterable, group]) => [
		sql(attributeId(key)),
		sql(key),
		sql(label),
		`${sql(type)}::public.spec_data_type`,
		sql(unit),
		sql(filterable),
		sql(group),
	]),
)

const brandId = (slug) => uuidFor(`brand:${slug}`)
const brandName = new Map(catalog.brands)
insert(
	'public.brands',
	['id', 'slug', 'name'],
	catalog.brands.map(([slug, name]) => [sql(brandId(slug)), sql(slug), sql(name)]),
)

const categoryId = (slug) => uuidFor(`category:${slug}`)
const leaves = []
const parents = []
const children = []
const templates = []
catalog.categories.forEach((top, topIndex) => {
	parents.push([
		sql(categoryId(top.slug)),
		'null',
		sql(top.slug),
		sql(top.name),
		sql(top.icon),
		topIndex,
	])
	top.specs.forEach((key, position) =>
		templates.push([sql(categoryId(top.slug)), sql(attributeId(key)), position]),
	)
	top.children.forEach((leaf, leafIndex) => {
		children.push([
			sql(categoryId(leaf.slug)),
			sql(categoryId(top.slug)),
			sql(leaf.slug),
			sql(leaf.name),
			sql(leaf.icon),
			leafIndex,
		])
		leaves.push(leaf)
	})
})
const categoryColumns = ['id', 'parent_id', 'slug', 'name', 'icon_key', 'position']
// Parents first: the category trigger derives depth and path from the parent row.
insert('public.categories', categoryColumns, parents)
insert('public.categories', categoryColumns, children)
insert('public.category_spec_attributes', ['category_id', 'attribute_id', 'position'], templates)

// --- Delivery zones and cities -------------------------------------------------------------
const zoneId = (key) => uuidFor(`delivery-zone:${key}`)
insert(
	'public.delivery_zones',
	['id', 'key', 'fee_minor', 'free_over_minor', 'min_days', 'max_days'],
	catalog.deliveryZones.map((zone) => [
		sql(zoneId(zone.key)),
		sql(zone.key),
		zone.fee * 100,
		zone.freeOver === null ? 'null' : zone.freeOver * 100,
		zone.minDays,
		zone.maxDays,
	]),
)
const zoneKeys = new Set(catalog.deliveryZones.map((zone) => zone.key))
const cityId = (name, province) => uuidFor(`city:${name}|${province}`)
insert(
	'public.cities',
	['id', 'name', 'province', 'zone_id', 'cod_available'],
	catalog.cities.map(([name, province, zone, cod]) => {
		if (!zoneKeys.has(zone)) throw new Error(`Unknown delivery zone ${zone} for ${name}`)
		return [sql(cityId(name, province)), sql(name), sql(province), sql(zoneId(zone)), sql(cod)]
	}),
)
// Stores name only their city; it must identify exactly one seeded city.
function storeCityId(store) {
	const matches = catalog.cities.filter(([name]) => name === store.city)
	if (matches.length !== 1) throw new Error(`Store ${store.slug}: city ${store.city} is not unique`)
	const [[name, province]] = matches
	return cityId(name, province)
}

// --- Vendors and stores --------------------------------------------------------------------
const INSTANCE = '00000000-0000-0000-0000-000000000000'
const userRows = []
const storeRows = []
for (const store of catalog.stores) {
	const userId = uuidFor(`vendor:${store.slug}`)
	userRows.push([
		sql(INSTANCE),
		sql(userId),
		sql('authenticated'),
		sql('authenticated'),
		sql(`vendor+${store.slug}@seed.electra.test`),
		// No password: seeded vendors exist for data, they cannot sign in.
		sql(''),
		sql('2026-10-01T09:00:00Z'),
		`'{"provider":"email","providers":["email"]}'::jsonb`,
		`${sql(JSON.stringify({ full_name: store.name, account_type: 'vendor' }))}::jsonb`,
		sql('2026-10-01T09:00:00Z'),
		sql('2026-10-01T09:00:00Z'),
	])
	storeRows.push([
		sql(uuidFor(`store:${store.slug}`)),
		sql(userId),
		sql(store.name),
		sql(store.slug),
		sql(`Electronics retailer in ${store.city}. Genuine products with warranty.`),
		`${sql(store.status)}::public.store_status`,
		sql(storeCityId(store)),
	])
}
// The profile trigger creates each vendor's profile, exactly as a real sign-up does.
insert(
	'auth.users',
	[
		'instance_id',
		'id',
		'aud',
		'role',
		'email',
		'encrypted_password',
		'email_confirmed_at',
		'raw_app_meta_data',
		'raw_user_meta_data',
		'created_at',
		'updated_at',
	],
	userRows,
)
insert(
	'public.stores',
	['id', 'owner_id', 'store_name', 'slug', 'description', 'status', 'city_id'],
	storeRows,
)

// --- Products ------------------------------------------------------------------------------
const productRows = []
const variantRows = []
const specRows = []
const imageRows = []
const stats = { products: 0, variants: 0, images: 0, specs: 0 }

const memoryLabel = ([ram, storage]) =>
	`${ram} GB / ${storage >= 1024 ? `${storage / 1024} TB` : `${storage} GB`}`

function listing({ leaf, model, store, kind }) {
	const brand = brandName.get(model.b)
	const title = model.n.toLowerCase().startsWith(brand.toLowerCase())
		? model.n
		: `${brand} ${model.n}`
	const suffix = kind === 'new' ? '' : ` (${kind === 'refurbished' ? 'Refurbished' : 'Open box'})`
	const fullTitle = `${title}${suffix}`
	const slug = slugify(`${title} ${kind === 'new' ? '' : kind} ${store.slug}`)
		.slice(0, 140)
		.replace(/-+$/, '')
	const productId = uuidFor(`product:${slug}`)
	const hasMemory = Array.isArray(model.mem) && model.mem.length > 0
	const optionNames = [...(hasMemory ? ['Memory'] : []), ...(model.c.length > 0 ? ['Colour'] : [])]

	const storeFactor = between(0.97, 1.04)
	const kindFactor =
		kind === 'refurbished' ? between(0.72, 0.85) : kind === 'open_box' ? between(0.88, 0.93) : 1
	const isPhone = PHONES.has(leaf.slug)

	let warrantyType = 'brand_official'
	let warrantyMonths = 12
	if (kind !== 'new') {
		warrantyType = 'seller'
		warrantyMonths = 3
	} else if (chance(0.15)) {
		warrantyType = 'seller'
		warrantyMonths = 6
	}
	const ptaStatus = !isPhone
		? 'not_required'
		: kind === 'new' && chance(0.08)
			? 'non_pta'
			: 'approved'
	const grade = kind === 'refurbished' ? pick(['A', 'A', 'B']) : null
	const published = new Date(
		PUBLISHED_BEFORE - integer(0, PUBLISH_WINDOW_MINUTES) * 60_000,
	).toISOString()
	const ratingCount = chance(0.15) ? 0 : integer(1, 900)
	const ratingAvg = ratingCount === 0 ? 0 : Math.round(between(3.6, 4.9) * 10) / 10

	productRows.push([
		sql(productId),
		sql(uuidFor(`store:${store.slug}`)),
		sql(categoryId(leaf.slug)),
		sql(brandId(model.b)),
		sql(slug),
		sql(fullTitle),
		sql(`${fullTitle}, sold by ${store.name}, ${store.city}.`),
		textArray(optionNames),
		`${sql(kind)}::public.product_condition`,
		sql(grade),
		`${sql(warrantyType)}::public.warranty_type`,
		warrantyMonths,
		`${sql(ptaStatus)}::public.pta_status`,
		`'active'::public.product_status`,
		sql(published),
		// Aggregates seeded directly until reviews and orders exist to derive them from.
		ratingAvg,
		ratingCount,
		integer(0, 2400),
	])
	stats.products += 1

	const memories = hasMemory ? model.mem : [null]
	const colours = model.c.length > 0 ? model.c : [null]
	let position = 0
	for (const memory of memories) {
		for (const colour of colours) {
			const values = [...(memory ? [memoryLabel(memory)] : []), ...(colour ? [colour] : [])]
			const price = retailMinor((model.p + (memory ? memory[2] : 0)) * storeFactor * kindFactor)
			const compareAt =
				kind === 'new' && chance(0.3) ? retailMinor((price / 100) * between(1.06, 1.22)) : null
			const stock = chance(0.1) ? 0 : chance(0.12) ? integer(1, 5) : integer(6, 60)
			const sku = `${slugify(model.b).slice(0, 6).toUpperCase()}-${productId.slice(0, 8).toUpperCase()}-${position}`
			variantRows.push([
				sql(uuidFor(`variant:${slug}:${values.join('|')}`)),
				sql(productId),
				sql(sku),
				textArray(values),
				price,
				compareAt === null || compareAt <= price ? 'null' : compareAt,
				stock,
				isPhone || leaf.slug.includes('laptop') ? 3 : 5,
				position,
			])
			position += 1
			stats.variants += 1
		}
	}

	const specValues = []
	for (const [key, value] of Object.entries(model.s)) specValues.push([key, value])
	if (hasMemory) {
		for (const ram of new Set(model.mem.map(([r]) => r))) specValues.push(['ram_gb', ram])
		for (const storage of new Set(model.mem.map(([, s]) => s)))
			specValues.push(['storage_gb', storage])
	}
	specValues.forEach(([key, value], index) => {
		const type = attributeType.get(key)
		if (!type) throw new Error(`Unknown spec attribute ${key} on ${title}`)
		specRows.push([
			sql(productId),
			sql(attributeId(key)),
			type === 'text' ? sql(value) : 'null',
			type === 'number' ? Number(value) : 'null',
			type === 'boolean' ? sql(Boolean(value)) : 'null',
			index,
		])
		stats.specs += 1
	})

	const imageCount = Math.min(leaf.images.length, integer(1, 3))
	const start = integer(0, leaf.images.length - 1)
	for (let index = 0; index < imageCount; index += 1) {
		const poolKey = leaf.images[(start + index) % leaf.images.length]
		imageRows.push([
			sql(uuidFor(`image:${slug}:${index}`)),
			sql(productId),
			sql(`seed/${poolKey}`),
			index,
			IMAGE_SIZE,
			IMAGE_SIZE,
			sql(`${fullTitle}, photo ${index + 1}`),
		])
		stats.images += 1
	}
}

const activeStores = catalog.stores.filter((store) => store.status === 'active')
const pendingStores = catalog.stores.filter((store) => store.status !== 'active')
for (const leaf of leaves) {
	for (const model of catalog.models[leaf.slug] ?? []) {
		const sellers = shuffled(activeStores).slice(0, integer(4, activeStores.length))
		for (const store of sellers) listing({ leaf, model, store, kind: 'new' })
		if (SECOND_HAND.has(leaf.slug) && chance(0.45)) {
			listing({
				leaf,
				model,
				store: pick(activeStores),
				kind: chance(0.7) ? 'refurbished' : 'open_box',
			})
		}
		// Listings of a pending store exist but must never be visible.
		if (pendingStores.length > 0 && chance(0.08))
			listing({ leaf, model, store: pendingStores[0], kind: 'new' })
	}
}

insert(
	'public.products',
	[
		'id',
		'store_id',
		'category_id',
		'brand_id',
		'slug',
		'title',
		'description',
		'option_names',
		'condition',
		'condition_grade',
		'warranty_type',
		'warranty_months',
		'pta_status',
		'status',
		'published_at',
		'rating_avg',
		'rating_count',
		'sold_count',
	],
	productRows,
)
insert(
	'public.product_variants',
	[
		'id',
		'product_id',
		'sku',
		'option_values',
		'price_minor',
		'compare_at_minor',
		'stock_on_hand',
		'max_per_order',
		'position',
	],
	variantRows,
)
insert(
	'public.product_specs',
	['product_id', 'attribute_id', 'value_text', 'value_number', 'value_bool', 'position'],
	specRows,
	'on constraint product_specs_unique_value do nothing',
)
insert(
	'public.product_images',
	['id', 'product_id', 'storage_key', 'position', 'width', 'height', 'alt_text'],
	imageRows,
)

const header = `-- GENERATED by scripts/seed/build-catalog.mjs from scripts/seed/catalog.json. Do not edit.
-- Regenerate with: pnpm seed:build
--
-- LOCAL DEVELOPMENT ONLY. Runs after migrations on \`supabase db reset\`. Never run it against a
-- hosted project: production catalog data comes from vendors and reviewed admin imports.
--
-- Seeded vendor accounts (vendor+<store>@seed.electra.test) have no password and cannot sign in.
-- Buyers still sign up through the app, so the sign-up trigger path is exercised as in production.
-- Prices are illustrative. Images are stock or generated placeholders: run \`pnpm seed:images\`.
--
-- ${stats.products} products, ${stats.variants} variants, ${stats.specs} spec values, ${stats.images} images,
-- ${catalog.stores.length} stores (${pendingStores.length} pending), ${catalog.brands.length} brands,
-- ${parents.length} top-level and ${children.length} leaf categories,
-- ${catalog.cities.length} cities in ${catalog.deliveryZones.length} delivery zones.
`
writeFileSync(OUT, `${header}\n${statements.join('\n\n')}\n`)
console.log(`Wrote ${OUT}: ${JSON.stringify(stats)}`)
