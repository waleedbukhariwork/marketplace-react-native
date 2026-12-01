import { assertPublishableKey, parseEnv } from '../env'

const fakeJwt = (payload: object) =>
	['header', btoa(JSON.stringify(payload)).replace(/=+$/, ''), 'signature'].join('.')

describe('parseEnv', () => {
	it('accepts a valid configuration', () => {
		expect(
			parseEnv({
				supabaseUrl: 'https://abc.supabase.co',
				supabasePublishableKey: 'sb_publishable_x',
			}),
		).toEqual({
			supabaseUrl: 'https://abc.supabase.co',
			supabasePublishableKey: 'sb_publishable_x',
		})
	})

	it('explains how to fix missing variables', () => {
		expect(() => parseEnv({ supabaseUrl: undefined, supabasePublishableKey: undefined })).toThrow(
			/EXPO_PUBLIC_SUPABASE_URL[\s\S]*\.env\.example/,
		)
	})
})

describe('assertPublishableKey', () => {
	it('rejects secret keys', () => {
		expect(() => assertPublishableKey('sb_secret_abc')).toThrow(/secret/)
	})

	it('rejects legacy service_role JWTs but allows anon JWTs', () => {
		expect(() => assertPublishableKey(fakeJwt({ role: 'service_role' }))).toThrow()
		expect(() => assertPublishableKey(fakeJwt({ role: 'anon' }))).not.toThrow()
	})
})
