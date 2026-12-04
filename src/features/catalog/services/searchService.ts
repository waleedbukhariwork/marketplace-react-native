import { supabase } from '@/lib/supabase/client'
import { unwrapAs } from '@/lib/supabase/result'

import { toProductCard } from './catalogService'
import { searchCorrectionRowSchema, searchSuggestionsRowSchema } from '../schemas/catalogSchemas'
import type { SearchSuggestions } from '../types'

export async function getSearchSuggestions(
	query: string,
	signal: AbortSignal,
): Promise<SearchSuggestions> {
	const row = unwrapAs(
		await supabase.rpc('search_suggestions', { p_query: query }).abortSignal(signal),
		searchSuggestionsRowSchema,
	)
	return { queries: row.queries, category: row.category, products: row.products.map(toProductCard) }
}

/** The words results were found for when typo correction changed them, otherwise null. */
export async function getSearchCorrection(
	query: string,
	signal: AbortSignal,
): Promise<string | null> {
	return unwrapAs(
		await supabase.rpc('correct_search_query', { p_query: query }).abortSignal(signal),
		searchCorrectionRowSchema,
	)
}
