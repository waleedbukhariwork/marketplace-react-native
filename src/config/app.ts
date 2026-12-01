export const appConfig = {
	network: {
		requestTimeoutMs: 15_000,
		supabaseTimeoutMs: 20_000,
	},
	query: {
		staleTimeMs: 30_000,
		profileStaleTimeMs: 5 * 60_000,
		maxRetries: 2,
	},
	splash: {
		maxVisibleMs: 6_000,
	},
} as const
