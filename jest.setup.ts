import { cleanup } from '@testing-library/react-native'

import type * as QueryClientModule from '@/lib/query/queryClient'
import * as testQueryClients from '@/test-utils/queryClients'

// Placeholder public config so env-reading modules load; the Supabase client is always mocked.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:56321'
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test'

jest.mock('@react-native-community/netinfo', () =>
	jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),
)

// Reanimated cannot load in Jest here (its resolver misreads pnpm paths); the sweep is pure motion.
jest.mock('@/components/ui/ShimmerSweep', () => ({ ShimmerSweep: () => null }))

jest.mock('expo-sqlite/kv-store', () => jest.requireActual('@/test-utils/kvStoreMock'))

// The app's own client is tracked too, so its cache timers are cleared after each test.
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

// Unmounted first: an observer that outlives its cleared client rebuilds its query and leaves a
// five-minute gc timer that keeps the Jest worker from exiting.
afterEach(async () => {
	await cleanup()
	testQueryClients.clearQueryClients()
})
