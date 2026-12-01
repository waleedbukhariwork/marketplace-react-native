// Placeholder public config so modules that read env can load in tests. The
// Supabase client itself is always mocked in unit tests; no network is used.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:54321'
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'

jest.mock('@react-native-community/netinfo', () =>
	jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),
)
