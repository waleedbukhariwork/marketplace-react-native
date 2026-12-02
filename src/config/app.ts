// Shared with the email generator and checked against supabase/config.toml by a test.
import otp from './otp.json'

export const appConfig = {
	auth: {
		otpLength: otp.length,
		otpExpirySeconds: otp.expirySeconds,
		resendCooldownMs: otp.resendCooldownSeconds * 1000,
		// A 429 may come from the hourly email cap or the 5-minute IP bucket; retrying sooner fails again.
		rateLimitBackoffMs: 5 * 60_000,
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
	splash: {
		maxVisibleMs: 6_000,
	},
} as const
