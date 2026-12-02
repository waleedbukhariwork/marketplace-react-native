import { createMemoryStore, useStore } from '@/lib/storage/createStore'
import type { CountdownWindow } from '@/lib/time/useCountdown'

import type { CodePurpose } from '../types'

/*
 * When each emailed code may next be resent, per purpose and email. Kept in memory only: it is a
 * UX mirror of Supabase's own limits (which survive an app restart and resync us with a 429), and
 * it must outlive the query cache, which is cleared on sign-out.
 */
const store = createMemoryStore<ReadonlyMap<string, CountdownWindow>>(new Map())

const keyFor = (purpose: CodePurpose, email: string) => `${purpose}:${email}`

export function startCodeCooldown(
	purpose: CodePurpose,
	email: string,
	durationMs: number,
	now: number = Date.now(),
): void {
	const cooldowns = new Map([...store.get()].filter(([, span]) => span.endsAt > now))
	cooldowns.set(keyFor(purpose, email), { startedAt: now, endsAt: now + durationMs })
	store.set(cooldowns)
}

export function useCodeCooldown(purpose: CodePurpose, email: string): CountdownWindow | null {
	return useStore(store, (cooldowns) => cooldowns.get(keyFor(purpose, email)) ?? null)
}

/** Test-only reset of module state. */
export function clearCodeCooldowns(): void {
	store.clear()
}
