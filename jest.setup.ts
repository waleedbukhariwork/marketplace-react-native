import type * as QueryClientModule from '@/lib/query/queryClient'
import * as testQueryClients from '@/test-utils/queryClients'

// Placeholder public config so modules that read env can load in tests. The
// Supabase client itself is always mocked in unit tests; no network is used.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:56321'
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'

jest.mock('@react-native-community/netinfo', () =>
	jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),
)

// The app's own client (`AppProviders`, hook tests) is tracked like the test client, so its cache
// timers are cleared after each test too.
jest.mock('@/lib/query/queryClient', () => {
	const actual = jest.requireActual<typeof QueryClientModule>('@/lib/query/queryClient')
	return {
		...actual,
		createQueryClient: () =>
			jest
				.requireActual<typeof testQueryClients>('@/test-utils/queryClients')
				.trackQueryClient(actual.createQueryClient()),
	}
})

afterEach(() => testQueryClients.clearQueryClients())
