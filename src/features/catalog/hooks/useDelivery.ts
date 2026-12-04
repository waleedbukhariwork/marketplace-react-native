import { useQuery } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { queryKeys } from '@/lib/query/queryKeys'
import { useRefetchOnFocus } from '@/lib/query/useRefetchOnFocus'

import { getDeliveryEstimate, listCities } from '../services/deliveryService'

export function useCities({ enabled = true }: { enabled?: boolean } = {}) {
	return useQuery({
		queryKey: queryKeys.catalog.cities,
		queryFn: ({ signal }) => listCities(signal),
		staleTime: appConfig.catalog.citiesStaleTimeMs,
		enabled,
	})
}

/** Null data once loaded means the city is unknown or no longer served. */
export function useDeliveryEstimate(cityId: string | null) {
	const queryKey = queryKeys.catalog.delivery(cityId ?? '')
	useRefetchOnFocus(queryKey, { enabled: cityId !== null })
	return useQuery({
		queryKey,
		queryFn: ({ signal }) => (cityId === null ? null : getDeliveryEstimate(cityId, signal)),
		staleTime: appConfig.catalog.deliveryStaleTimeMs,
		enabled: cityId !== null,
	})
}
