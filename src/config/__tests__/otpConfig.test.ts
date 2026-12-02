import { appConfig } from '../app'

// The code length and lifetime are set in three places that can't import each other: the app,
// the local Supabase config (mirrored in the hosted dashboard) and the generated emails.
const { readFileSync } = jest.requireActual<{
	readFileSync: (path: string, encoding: 'utf8') => string
}>('fs')
// Jest runs from the repository root.
const read = (path: string) => readFileSync(path, 'utf8')

function tomlValue(toml: string, section: string, key: string): string {
	const body = toml.split(`[${section}]`)[1]?.split(/^\[/m)[0] ?? ''
	const match = body.match(new RegExp(`^${key}\\s*=\\s*"?([^"\\n]+)"?`, 'm'))
	if (!match?.[1]) throw new Error(`${section}.${key} missing from supabase/config.toml`)
	return match[1].trim()
}

describe('one-time code configuration', () => {
	const toml = read('supabase/config.toml')

	it('matches the local Supabase auth config', () => {
		expect(Number(tomlValue(toml, 'auth.email', 'otp_length'))).toBe(appConfig.auth.otpLength)
		expect(Number(tomlValue(toml, 'auth.email', 'otp_expiry'))).toBe(
			appConfig.auth.otpExpirySeconds,
		)
		expect(tomlValue(toml, 'auth.email', 'max_frequency')).toBe(
			`${appConfig.auth.resendCooldownMs / 1000}s`,
		)
	})

	it.each(['confirmation.html', 'recovery.html'])(
		'is stated correctly in %s (run `pnpm email:build` after a change)',
		(template) => {
			const minutes = Math.round(appConfig.auth.otpExpirySeconds / 60)
			expect(read(`supabase/templates/${template}`)).toContain(
				`This code expires in ${minutes} minutes`,
			)
		},
	)
})
