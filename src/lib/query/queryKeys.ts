export const queryKeys = {
	profile: {
		all: ['profile'] as const,
		own: (userId: string) => ['profile', 'own', userId] as const,
	},
	// Private: keyed by user id, so one account's data can never answer for another's.
	cart: {
		all: ['cart'] as const,
		own: (userId: string, cityId: string | null) => ['cart', 'own', userId, cityId] as const,
		/** A guest's device cart, priced by the server; the lines are part of the key. */
		guestQuote: (
			lines: readonly { variantId: string; quantity: number }[],
			cityId: string | null,
		) => ['cart', 'guest', lines, cityId] as const,
	},
	addresses: {
		all: ['addresses'] as const,
		list: (userId: string) => ['addresses', 'list', userId] as const,
	},
	checkout: {
		quotes: ['checkout', 'quote'] as const,
		quote: (userId: string, addressId: string) => ['checkout', 'quote', userId, addressId] as const,
		placed: (userId: string, checkoutId: string) =>
			['checkout', 'placed', userId, checkoutId] as const,
	},
	orders: {
		own: (userId: string) => ['orders', userId] as const,
		/** `group` null is every order. */
		list: (userId: string, group: string | null) => ['orders', userId, 'list', group] as const,
		detail: (userId: string, orderId: string) => ['orders', userId, 'detail', orderId] as const,
		counts: (userId: string) => ['orders', userId, 'counts'] as const,
		latestActive: (userId: string) => ['orders', userId, 'latest-active'] as const,
	},
	wishlist: {
		ids: (userId: string) => ['wishlist', 'ids', userId] as const,
		list: (userId: string) => ['wishlist', 'list', userId] as const,
	},
	notifications: {
		preferences: (userId: string) => ['notifications', 'preferences', userId] as const,
	},
	// Public data: keys carry no user id, so guests and buyers share one cache.
	catalog: {
		home: ['catalog', 'home'] as const,
		categories: ['catalog', 'categories'] as const,
		/** `filters` must be normalised (sorted, de-duplicated) so equal filters share a key. */
		list: (filters: object) => ['catalog', 'list', filters] as const,
		/** Filters without the sort: ordering never changes how many match. */
		count: (filters: object) => ['catalog', 'count', filters] as const,
		facets: (scope: { categorySlug: string | null; query: string | null; exactQuery: boolean }) =>
			['catalog', 'facets', scope] as const,
		suggestions: (query: string) => ['catalog', 'suggestions', query] as const,
		correction: (query: string) => ['catalog', 'correction', query] as const,
		product: (slug: string) => ['catalog', 'product', slug] as const,
		/** Ordered ids: the order is part of the result. */
		cards: (ids: readonly string[]) => ['catalog', 'cards', ids] as const,
		cities: ['catalog', 'cities'] as const,
		delivery: (cityId: string) => ['catalog', 'delivery', cityId] as const,
	},
} as const

// Every fixed segment above; anything else (ids, search text, filters) is a value and never logged.
const KEY_NAMES: ReadonlySet<string> = new Set([
	'addresses',
	'cards',
	'cart',
	'catalog',
	'categories',
	'checkout',
	'cities',
	'correction',
	'count',
	'counts',
	'delivery',
	'detail',
	'facets',
	'guest',
	'home',
	'ids',
	'latest-active',
	'list',
	'notifications',
	'orders',
	'own',
	'placed',
	'preferences',
	'product',
	'profile',
	'quote',
	'suggestions',
	'wishlist',
])

/** Names which request a key belongs to, e.g. `orders.latest-active`, without any of its values. */
export function queryKeyLabel(key: readonly unknown[] | undefined): string | undefined {
	const names = key?.filter((segment) => typeof segment === 'string' && KEY_NAMES.has(segment))
	return names && names.length > 0 ? names.join('.') : undefined
}
