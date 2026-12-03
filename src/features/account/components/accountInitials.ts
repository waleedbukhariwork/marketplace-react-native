const firstLetter = (word: string | undefined): string => (word ? (Array.from(word)[0] ?? '') : '')

/** Up to two letters for the avatar: first and last name, else the email's first letter. */
export function accountInitials(
	fullName: string | null | undefined,
	email: string | null | undefined,
): string | null {
	const words = fullName?.trim().split(/\s+/).filter(Boolean) ?? []
	const letters =
		words.length > 0
			? firstLetter(words[0]) + (words.length > 1 ? firstLetter(words.at(-1)) : '')
			: firstLetter(email?.trim())
	return letters === '' ? null : letters.toLocaleUpperCase()
}
