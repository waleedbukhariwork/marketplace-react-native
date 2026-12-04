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
	shopOrders: '/shop/orders',
	shopProfile: '/shop/account/profile',
	shopSecurity: '/shop/account/security',
	shopNotifications: '/shop/account/notifications',
	shopDeleteAccount: '/shop/account/delete',
	vendorHome: '/vendor',
} as const satisfies Record<string, Href>

/** Routes with parameters. Build them here so screens never assemble paths by hand. */
export const hrefs = {
	category: (slug: string): Href => ({ pathname: '/shop/c/[slug]', params: { slug } }),
	product: (slug: string): Href => ({ pathname: '/shop/p/[slug]', params: { slug } }),
	/** The full-screen photos of the variant shown, opened at the photo with zero-based `index`. */
	productPhotos: (slug: string, variantId: string, index: number): Href => ({
		pathname: '/shop/p/[slug]/photos',
		params: { slug, variant: variantId, photo: String(index) },
	}),
	/** The search screen starting from text the buyer already typed; empty search is `routes.shopSearch`. */
	search: (query: string): Href => ({ pathname: routes.shopSearch, params: { q: query } }),
	searchResults: ({ query, categorySlug }: { query: string; categorySlug?: string }): Href => ({
		pathname: '/shop/results',
		params: categorySlug ? { q: query, category: categorySlug } : { q: query },
	}),
	/** The new-address form for a screen that selects the new address on return. */
	newAddress: (purpose: 'checkout'): Href => ({
		pathname: routes.shopNewAddress,
		params: { purpose },
	}),
	editAddress: (id: string): Href => ({ pathname: '/shop/addresses/[id]', params: { id } }),
	/** Order history filtered to one status group; the screen treats an unknown group as all. */
	orders: (statusGroup?: string): Href =>
		statusGroup
			? { pathname: routes.shopOrders, params: { status: statusGroup } }
			: routes.shopOrders,
	order: (id: string): Href => ({ pathname: '/shop/orders/[id]', params: { id } }),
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
