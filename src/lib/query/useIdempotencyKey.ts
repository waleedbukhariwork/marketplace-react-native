import { uuid } from 'expo'
import { useState } from 'react'

/**
 * A random UUID (v4) that stays the same for the life of the component: one per attempt at a
 * non-repeatable action (placing an order), reused for every retry of it. `reuse` continues an
 * earlier attempt whose outcome is unknown. Generated natively (Foundation `UUID` on iOS,
 * `java.util.UUID.randomUUID` on Android); never `Math.random`.
 */
export function useIdempotencyKey(reuse: string | null = null): string {
	const [key] = useState(() => reuse ?? uuid.v4())
	return key
}
