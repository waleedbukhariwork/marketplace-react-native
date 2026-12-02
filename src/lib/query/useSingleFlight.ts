import { useCallback, useRef } from 'react'

/**
 * Runs at most one task at a time. Use with `mutateAsync` where a double tap or an automatic
 * submit must never send two requests: `isPending` only blocks from the next render on.
 */
export function useSingleFlight(): (task: () => Promise<unknown>) => void {
	const busy = useRef(false)
	return useCallback((task) => {
		if (busy.current) return
		busy.current = true
		task()
			// Failures are already exposed through the mutation's `error` state and the mutation cache.
			.catch(() => undefined)
			.finally(() => {
				busy.current = false
			})
	}, [])
}
