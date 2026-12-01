import { en, type Messages } from './en'

export type { Messages }

// Resolved once at startup (a locale or RTL change requires an app restart anyway).
// To add a language: add a `Messages` catalog, then pick it here from the device locale.
export const copy: Messages = en

/** Replaces `{name}` placeholders. Unknown placeholders are left intact so gaps are visible. */
export function formatMessage(template: string, values: Record<string, string | number>): string {
	return template.replace(/\{(\w+)\}/g, (match, key: string) =>
		key in values ? String(values[key]) : match,
	)
}
