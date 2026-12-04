// Shared with the email generator and checked against supabase/config.toml by a test.
import images from './images.json'
import otp from './otp.json'

export type SupportLink = 'help' | 'terms' | 'privacy' | 'returns'

// The owner publishes these pages; each row in Help & legal appears once its URL is set.
const supportUrls: Record<SupportLink, string | null> = {
	help: null,
	terms: null,
	privacy: null,
	returns: null,
}

export const appConfig = {
	auth: {
		otpLength: otp.length,
		otpExpirySeconds: otp.expirySeconds,
		resendCooldownMs: otp.resendCooldownSeconds * 1000,
		// A 429 may come from the hourly email cap or the 5-minute IP bucket; retrying sooner fails again.
		rateLimitBackoffMs: 5 * 60_000,
		// A sign-in started for an action resumes it only if finished within this window.
		accountIntentTtlMs: 15 * 60_000,
	},
	network: {
		requestTimeoutMs: 15_000,
		supabaseTimeoutMs: 20_000,
	},
	query: {
		staleTimeMs: 30_000,
		profileStaleTimeMs: 5 * 60_000,
		maxRetries: 2,
	},
	catalog: {
		// Prices and price filters are in one currency until the marketplace expands.
		currency: 'PKR',
		homeStaleTimeMs: 5 * 60_000,
		// Category trees change rarely; a day keeps the tabs instant on poor networks.
		categoriesStaleTimeMs: 24 * 60 * 60_000,
		listStaleTimeMs: 60_000,
		facetsStaleTimeMs: 5 * 60_000,
		// Price and stock on the product page: short, and revalidated whenever the screen regains focus.
		productStaleTimeMs: 30_000,
		citiesStaleTimeMs: 24 * 60 * 60_000,
		// Arrival dates move at midnight in Pakistan; a few minutes keeps them current.
		deliveryStaleTimeMs: 5 * 60_000,
		keySpecCount: 6,
		recentlyViewedMax: 20,
		imageMaxZoom: 3,
		imageDoubleTapZoom: 2,
		// Pulled a fifth of a small phone down, or flicked down, a photo closes the viewer (pt, pt/s).
		// `slop` decides paging versus closing: whichever axis the finger passes first.
		photoDismiss: { distance: 120, velocity: 1000, slop: 12, minScale: 0.85 },
		// Bounds a photo position taken from a link; galleries are far smaller.
		maxPhotoIndex: 99,
		// Mirrors the server's filter limits so a deep link cannot build a request it would reject.
		maxBrandFilters: 20,
		maxSpecFilters: 10,
		maxValuesPerSpec: 20,
	},
	search: {
		// Longer than a typical gap between keystrokes on a phone, so a word sends one request.
		suggestDebounceMs: 250,
		// Mirrors the server: one character matches half the catalog, so suggestions start at two.
		minSuggestLength: 2,
		// The server reads the first 100 characters (and rejects more than 200).
		maxQueryLength: 100,
		suggestStaleTimeMs: 60_000,
		recentMax: 10,
		// Counts above this are shown as "1,000+": exact large numbers add nothing for buyers.
		resultCountCap: 1000,
		// Mirrors the server: relevance pages stop at 400 rows, so a larger count under it reads "400+".
		relevanceResultCap: 400,
	},
	cart: {
		// Prices and stock change at any time: always revalidated when the cart is shown.
		staleTimeMs: 0,
		// Mirrors the server: 50 lines, at most 10 of a variant (the variant may allow fewer).
		maxLines: 50,
		maxQuantity: 10,
	},
	wishlist: {
		staleTimeMs: 5 * 60_000,
		// Mirrors the server's limit, for the message shown when it is reached.
		maxItems: 200,
	},
	notifications: {
		preferencesStaleTimeMs: 5 * 60_000,
	},
	addresses: {
		staleTimeMs: 5 * 60_000,
		// Mirrors the server's limit so the screen can explain it before the buyer types anything.
		maxPerBuyer: 10,
	},
	checkout: {
		// Prices, stock and limits change at any time: always revalidated before ordering.
		quoteStaleTimeMs: 0,
		// A placed checkout is a snapshot that never changes.
		placedStaleTimeMs: 5 * 60_000,
		// An attempt whose outcome is unknown (connection lost) keeps its key this long, so returning
		// to checkout retries it instead of risking a second order.
		unconfirmedAttemptTtlMs: 30 * 60_000,
	},
	orders: {
		// Sellers move orders along during the day; history itself never changes.
		staleTimeMs: 60_000,
	},
	support: {
		urls: supportUrls,
	},
	storage: {
		// On-device preferences (recent searches, delivery city, recently viewed); never secrets.
		deviceDatabase: 'electra-device.db',
	},
	images: {
		productBucket: 'product-images',
		// Pre-rendered widths in Storage (`<key>/<width>.webp`), shared with the seed image builder.
		renditionWidths: images.renditionWidths,
	},
	pagination: {
		pageSize: 20,
		// The server clamps every page to this size as well; never rely on the client limit.
		maxPageSize: 50,
		// Fraction of the visible length from the end at which an infinite list loads the next page.
		endReachedThreshold: 0.5,
	},
	splash: {
		maxVisibleMs: 6_000,
	},
} as const
