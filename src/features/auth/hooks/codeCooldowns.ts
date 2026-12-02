import { useSyncExternalStore } from 'react'

import type { CountdownWindow } from '@/lib/time/useCountdown'

import type { CodePurpose } from '../types'

/*
 * When each emailed code may next be resent, per purpose and email. Kept in memory only: it is a
 * UX mirror of Supabase's own limits (which survive an app restart and resync us with a 429), and
 * it must outlive the query cache, which is cleared on sign-out.
 */
const cooldowns = new Map<string, CountdownWindow>()
const listeners = new Set<() => void>()

const keyFor = (purpose: CodePurpose, email: string) => `${purpose}:${email}`

export function startCodeCooldown(
	purpose: CodePurpose,
	email: string,
	durationMs: number,
	now: number = Date.now(),
): void {
	for (const [key, span] of cooldowns) if (span.endsAt <= now) cooldowns.delete(key)
	cooldowns.set(keyFor(purpose, email), { startedAt: now, endsAt: now + durationMs })
	listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void): () => void {
	listeners.add(notify)
	return () => listeners.delete(notify)
}

export function useCodeCooldown(purpose: CodePurpose, email: string): CountdownWindow | null {
	return useSyncExternalStore(subscribe, () => cooldowns.get(keyFor(purpose, email)) ?? null)
}

/** Test-only reset of module state. */
export function clearCodeCooldowns(): void {
	cooldowns.clear()
}
