import { z } from 'zod'

import { appConfig } from '@/config/app'
import { createDeviceStore, useStore } from '@/lib/storage/createStore'
import { deviceKeys } from '@/lib/storage/deviceStore'

import { slugSchema } from '../schemas/catalogSchemas'
import type { CategoryRef } from '../types'

/*
 * Products the buyer opened, most recent first. Device-only by design: browsing history is
 * personal, so it never reaches the server. Kept across launches. Holds ids, not prices: the rail
 * fetches current cards, so it never shows a stale price or a withdrawn product.
 */
export interface RecentlyViewedEntry {
	productId: string
	slug: string
	/** Where to send the buyer if the product is later withdrawn. */
	category: Pick<CategoryRef, 'slug' | 'name'> | null
}

const entrySchema = z.object({
	productId: z.uuid(),
	slug: slugSchema,
	category: z.object({ slug: slugSchema, name: z.string().min(1) }).nullable(),
})

// Entry by entry: one unreadable entry is dropped instead of discarding the whole history.
const storedSchema = z.array(z.unknown()).transform((items) =>
	items
		.flatMap((item) => {
			const entry = entrySchema.safeParse(item)
			return entry.success ? [entry.data] : []
		})
		.slice(0, appConfig.catalog.recentlyViewedMax),
)

const store = createDeviceStore<readonly RecentlyViewedEntry[]>(
	deviceKeys.recentlyViewed,
	storedSchema,
	[],
)

export function recordProductView(entry: RecentlyViewedEntry): void {
	const entries = store.get()
	const [latest] = entries
	if (
		latest?.productId === entry.productId &&
		latest.slug === entry.slug &&
		latest.category?.slug === entry.category?.slug
	) {
		return
	}
	store.set(
		[entry, ...entries.filter((item) => item.productId !== entry.productId)].slice(
			0,
			appConfig.catalog.recentlyViewedMax,
		),
	)
}

export function useRecentlyViewed(): readonly RecentlyViewedEntry[] {
	return useStore(store)
}

export function clearRecentlyViewed(): void {
	if (store.get().length > 0) store.clear()
}
