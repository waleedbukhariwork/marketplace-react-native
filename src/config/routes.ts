import type { Href } from 'expo-router'

export const routes = {
	root: '/',
	signIn: '/sign-in',
	signUp: '/sign-up',
	verifyEmail: '/verify-email',
	forgotPassword: '/forgot-password',
	resetPassword: '/reset-password',
	newPassword: '/new-password',
	accountIssue: '/account-issue',
	shopHome: '/shop',
	shopCategories: '/shop/categories',
	shopCart: '/shop/cart',
	shopAccount: '/shop/account',
	shopSearch: '/shop/search',
	shopWishlist: '/shop/wishlist',
	shopCheckout: '/shop/checkout',
	shopAddresses: '/shop/addresses',
	shopNewAddress: '/shop/addresses/new',
	vendorHome: '/vendor',
} as const satisfies Record<string, Href>

/** Routes with parameters. Build them here so screens never assemble paths by hand. */
export const hrefs = {
	category: (slug: string): Href => ({ pathname: '/shop/c/[slug]', params: { slug } }),
	product: (slug: string): Href => ({ pathname: '/shop/p/[slug]', params: { slug } }),
	/** The search screen, optionally starting from text the buyer already typed. */
	search: (query?: string): Href =>
		query ? { pathname: '/shop/search', params: { q: query } } : '/shop/search',
	searchResults: ({ query, categorySlug }: { query: string; categorySlug?: string }): Href => ({
		pathname: '/shop/results',
		params: categorySlug ? { q: query, category: categorySlug } : { q: query },
	}),
	/** The new-address form; with a purpose, the screen that asked for it selects it on return. */
	newAddress: (purpose?: 'checkout'): Href =>
		purpose ? { pathname: '/shop/addresses/new', params: { purpose } } : '/shop/addresses/new',
	editAddress: (id: string): Href => ({ pathname: '/shop/addresses/[id]', params: { id } }),
	/** The confirmation for a placed checkout (its id, not an order number). */
	orderPlaced: (checkoutId: string): Href => ({
		pathname: '/shop/order-placed/[id]',
		params: { id: checkoutId },
	}),
}

/** Plain paths for links that leave the app (sharing); turned into full URLs with the app scheme. */
export const sharePaths = {
	product: (slug: string): string => `/shop/p/${encodeURIComponent(slug)}`,
}
