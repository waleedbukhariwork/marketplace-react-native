export interface SuggestionPart {
	text: string
	/** Part of what the buyer typed (shown plain); the rest is the prediction (shown bold). */
	typed: boolean
}

/**
 * Splits a suggestion around the first case-insensitive occurrence of the typed text. A
 * suggestion that does not contain it (a corrected typo) is all prediction.
 */
export function suggestionParts(suggestion: string, typed: string): SuggestionPart[] {
	const needle = typed.trim().toLocaleLowerCase()
	const start = needle === '' ? -1 : suggestion.toLocaleLowerCase().indexOf(needle)
	if (start === -1) return [{ text: suggestion, typed: false }]
	const end = start + needle.length
	return [
		{ text: suggestion.slice(0, start), typed: false },
		{ text: suggestion.slice(start, end), typed: true },
		{ text: suggestion.slice(end), typed: false },
	].filter((part) => part.text !== '')
}
