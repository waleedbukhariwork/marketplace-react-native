import { useCallback, useEffect, useRef } from 'react'

import { useCustomerId } from './useCustomerId'

/**
 * Whether an account is still the signed-in customer, checked when a late response arrives: one
 * that lands after sign-out (or an account switch) must not reach the cache.
 */
export function useIsCurrentCustomer(): (userId: string) => boolean {
	const userId = useCustomerId()
	const current = useRef(userId)
	useEffect(() => {
		current.current = userId
	}, [userId])
	return useCallback((candidate) => candidate === current.current, [])
}
