import { useSyncExternalStore } from 'react'
import { z } from 'zod'

import { appConfig } from '@/config/app'
import {
	deviceKeys,
	readDeviceValue,
	removeDeviceValue,
	writeDeviceValue,
} from '@/lib/storage/deviceStore'

import { slugSchema } from '../schemas/catalogSchemas'
import type { CategoryRef } from '../types'

/*
 * Products the buyer opened, most recent first. Device-only by design (plan: privacy), kept
 * across launches. Holds ids, not prices: the rail fetches current cards, so it never shows a
 * stale price or a withdrawn product.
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

let entries: readonly RecentlyViewedEntry[] =
	readDeviceValue(deviceKeys.recentlyViewed, storedSchema) ?? []
const listeners = new Set<() => void>()

export function recordProductView(entry: RecentlyViewedEntry): void {
	const [latest] = entries
	if (
		latest?.productId === entry.productId &&
		latest.slug === entry.slug &&
		latest.category?.slug === entry.category?.slug
	) {
		return
	}
	entries = [entry, ...entries.filter((item) => item.productId !== entry.productId)].slice(
		0,
		appConfig.catalog.recentlyViewedMax,
	)
	writeDeviceValue(deviceKeys.recentlyViewed, entries)
	listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void): () => void {
	listeners.add(notify)
	return () => listeners.delete(notify)
}

export function useRecentlyViewed(): readonly RecentlyViewedEntry[] {
	return useSyncExternalStore(subscribe, () => entries)
}

export function clearRecentlyViewed(): void {
	if (entries.length === 0) return
	entries = []
	removeDeviceValue(deviceKeys.recentlyViewed)
	listeners.forEach((notify) => notify())
}
