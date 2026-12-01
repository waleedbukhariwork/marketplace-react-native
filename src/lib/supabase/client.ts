import 'react-native-url-polyfill/auto'

import { createClient } from '@supabase/supabase-js'
import { AppState, Platform } from 'react-native'

import { appConfig } from '@/config/app'
import { env } from '@/config/env'
import { fetchWithTimeout } from '@/lib/api'

import type { Database } from './database.types'
import { secureSessionStorage } from './secureSessionStorage'

/** The only Supabase client. Import it from feature services, never from UI. */
export const supabase = createClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
	auth: {
		storage: secureSessionStorage,
		autoRefreshToken: true,
		persistSession: true,
		detectSessionInUrl: false,
	},
	global: {
		fetch: (input, init) => fetchWithTimeout(input, init, appConfig.network.supabaseTimeoutMs),
	},
})

// Refresh tokens only while foregrounded, as Supabase recommends for React Native.
if (Platform.OS !== 'web') {
	AppState.addEventListener('change', (state) => {
		if (state === 'active') void supabase.auth.startAutoRefresh()
		else void supabase.auth.stopAutoRefresh()
	})
}
