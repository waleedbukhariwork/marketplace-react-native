import { useQuery } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { useCustomerId } from '@/features/auth/hooks/useCustomerId'
import type { PageRequest } from '@/lib/query/page'
import { queryKeys } from '@/lib/query/queryKeys'
import { usePaginatedQuery } from '@/lib/query/usePaginatedQuery'
import { useRefetchOnFocus } from '@/lib/query/useRefetchOnFocus'

import {
	getLatestActiveOrder,
	getOrder,
	getOrderCounts,
	listOrders,
} from '../services/orderService'
import type { OrderStatusGroup, OrderSummary } from '../types'

const orderKey = (order: OrderSummary) => order.id

/** The signed-in customer's orders in `group` (null for all), newest first. */
export function useOrdersPage(group: OrderStatusGroup | null) {
	const userId = useCustomerId()
	const enabled = userId !== null
	const queryKey = queryKeys.orders.list(userId ?? '', group)
	useRefetchOnFocus(queryKey, { enabled, paginated: true })
	return usePaginatedQuery({
		queryKey,
		fetchPage: (request: PageRequest) => listOrders(group, request),
		getItemKey: orderKey,
		staleTime: appConfig.orders.staleTimeMs,
		enabled,
	})
}

/** One order; null when it is unknown or not the caller's. */
export function useOrder(orderId: string | null) {
	const userId = useCustomerId()
	return useQuery({
		queryKey: queryKeys.orders.detail(userId ?? '', orderId ?? ''),
		queryFn: ({ signal }) => (orderId === null ? null : getOrder(orderId, signal)),
		staleTime: appConfig.orders.staleTimeMs,
		enabled: userId !== null && orderId !== null,
	})
}

export function useOrderCounts() {
	const userId = useCustomerId()
	const enabled = userId !== null
	const queryKey = queryKeys.orders.counts(userId ?? '')
	useRefetchOnFocus(queryKey, { enabled })
	return useQuery({
		queryKey,
		queryFn: ({ signal }) => getOrderCounts(signal),
		staleTime: appConfig.orders.staleTimeMs,
		enabled,
	})
}

/** The newest order still in progress, or null; asked for only while the counts show one. */
export function useLatestActiveOrder(): OrderSummary | null {
	const userId = useCustomerId()
	const { data: counts } = useOrderCounts()
	const active = counts !== undefined && counts.processing + counts.on_the_way > 0
	const enabled = userId !== null && active
	const queryKey = queryKeys.orders.latestActive(userId ?? '')
	useRefetchOnFocus(queryKey, { enabled })
	const { data } = useQuery({
		queryKey,
		queryFn: ({ signal }) => getLatestActiveOrder(signal),
		staleTime: appConfig.orders.staleTimeMs,
		enabled,
	})
	return active ? (data ?? null) : null
}
