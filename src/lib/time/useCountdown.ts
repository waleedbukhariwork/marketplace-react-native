import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

const SECOND_MS = 1000

/** A wall-clock interval in epoch milliseconds. */
export interface CountdownWindow {
	startedAt: number
	endsAt: number
}

/** Whole seconds left in `span` at `nowMs`, at least 0. */
export function secondsLeft(span: CountdownWindow | null, nowMs: number): number {
	if (!span) return 0
	return Math.max(0, Math.ceil((span.endsAt - nowMs) / SECOND_MS))
}

/** `m:ss`, e.g. 42 → "0:42", 300 → "5:00". */
export function formatCountdown(totalSeconds: number): string {
	const minutes = Math.floor(totalSeconds / 60)
	const seconds = totalSeconds % 60
	return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * Seconds remaining in a wall-clock window. Always derived from `Date.now()`, never from counting
 * ticks, so it stays correct across backgrounding and remounts. One timer per caller, aligned to
 * the next second, and only while time remains.
 */
export function useCountdown(span: CountdownWindow | null): number {
	const endsAt = span?.endsAt ?? null
	const [clock, setClock] = useState(() => ({ endsAt, now: Date.now() }))

	// A new window was recorded at `startedAt`, which is the current time without an impure read.
	let now = clock.now
	if (clock.endsAt !== endsAt) {
		now = span?.startedAt ?? clock.now
		setClock({ endsAt, now })
	}
	const remaining = secondsLeft(span, now)

	useEffect(() => {
		if (endsAt === null || remaining === 0) return
		const refresh = () => setClock({ endsAt, now: Date.now() })
		const timer = setTimeout(refresh, (endsAt - Date.now()) % SECOND_MS || SECOND_MS)
		const subscription = AppState.addEventListener('change', (state) => {
			if (state === 'active') refresh()
		})
		return () => {
			clearTimeout(timer)
			subscription.remove()
		}
	}, [endsAt, remaining])

	return remaining
}
