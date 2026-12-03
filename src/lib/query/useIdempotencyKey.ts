import { uuid } from 'expo'
import { useState } from 'react'

/**
 * A native UUID for the component's life, reused for every retry; `reuse` continues an attempt
 * whose outcome is unknown. Never `Math.random`.
 */
export function useIdempotencyKey(reuse: string | null = null): string {
	const [key] = useState(() => reuse ?? uuid.v4())
	return key
}
