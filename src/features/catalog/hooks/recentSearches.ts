import { z } from 'zod'

import { appConfig } from '@/config/app'
import { createDeviceStore, useStore } from '@/lib/storage/createStore'
import { deviceKeys } from '@/lib/storage/deviceStore'

import { normalizeSearchQuery } from '../schemas/catalogSchemas'

/*
 * The buyer's recent searches, newest first. Device-only by design: what someone searches for is
 * personal, so it never reaches the server. Kept across launches in device storage.
 */
const storedSchema = z.array(z.string()).transform((items) =>
	items
		.map((item) => normalizeSearchQuery(item))
		.filter((item): item is string => item !== null)
		.slice(0, appConfig.search.recentMax),
)

const store = createDeviceStore<readonly string[]>(deviceKeys.recentSearches, storedSchema, [])

/** Expects normalised text; the same words in another case replace the older entry. */
export function recordSearch(query: string): void {
	const key = query.toLocaleLowerCase()
	const searches = store.get()
	if (searches[0]?.toLocaleLowerCase() === key && searches[0] === query) return
	store.set(
		[query, ...searches.filter((item) => item.toLocaleLowerCase() !== key)].slice(
			0,
			appConfig.search.recentMax,
		),
	)
}

export function clearRecentSearches(): void {
	if (store.get().length === 0) return
	store.set([])
}

export function useRecentSearches(): readonly string[] {
	return useStore(store)
}
