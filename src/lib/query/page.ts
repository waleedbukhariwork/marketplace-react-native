import type { InfiniteData } from '@tanstack/react-query'
import { z } from 'zod'

import { appConfig } from '@/config/app'

/**
 * Opaque position in a server-ordered list. Only the server creates and reads it; the client
 * echoes it back unchanged, so sort keys and their encoding can change without an app release.
 */
export const pageCursorSchema = z.string().min(1).max(1024).brand<'PageCursor'>()
export type PageCursor = z.infer<typeof pageCursorSchema>

export interface Page<T> {
	items: readonly T[]
	/** `null` when there is nothing after this page. */
	nextCursor: PageCursor | null
}

/** A paginated list in the query cache. */
export type Pages<T> = InfiniteData<Page<T>, PageCursor | null>

/** Only the first page, so the next fetch restarts the list instead of re-walking every cursor. */
export function firstPageOnly<T>(data: Pages<T> | undefined): Pages<T> | undefined {
	return data ? { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) } : data
}

export interface PageRequest {
	cursor: PageCursor | null
	limit: number
	signal: AbortSignal
}

/**
 * Validates the envelope every paginated endpoint returns, `{ items, next_cursor }`, and maps it
 * to `Page<T>`. Services parse with this so a malformed page fails as one typed error.
 */
export function pageSchema<Item extends z.ZodType>(item: Item) {
	return z
		.object({
			items: z.array(item).max(appConfig.pagination.maxPageSize),
			next_cursor: pageCursorSchema.nullable(),
		})
		.transform(({ items, next_cursor }): Page<z.output<Item>> => ({
			items,
			nextCursor: next_cursor,
		}))
}
