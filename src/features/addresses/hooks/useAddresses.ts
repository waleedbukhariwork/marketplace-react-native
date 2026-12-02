import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useEffectEvent } from 'react'

import { appConfig } from '@/config/app'
import { useCustomerId } from '@/features/auth/hooks/useCustomerId'
import { queryKeys } from '@/lib/query/queryKeys'

import {
	createAddress,
	deleteAddress,
	listAddresses,
	makeDefaultAddress,
	updateAddress,
} from '../services/addressService'
import type { AddressInput } from '../types'

/** The signed-in customer's addresses, default first. Empty (disabled) for guests. */
export function useAddresses() {
	const userId = useCustomerId()
	return useQuery({
		queryKey: queryKeys.addresses.list(userId ?? ''),
		queryFn: ({ signal }) => listAddresses(signal),
		staleTime: appConfig.addresses.staleTimeMs,
		enabled: userId !== null,
	})
}

/** Addresses changed: lists and every checkout quote (delivery depends on the city) refresh. */
function useAddressesChanged(): () => Promise<void> {
	const queryClient = useQueryClient()
	return useCallback(async () => {
		await Promise.all([
			queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all }),
			queryClient.invalidateQueries({ queryKey: queryKeys.checkout.quotes }),
		])
	}, [queryClient])
}

export interface SaveAddressVariables {
	/** Omitted for a new address. */
	id?: string
	input: AddressInput
}

const createdListeners = new Set<(addressId: string) => void>()

/**
 * Calls `onCreated` with the id of each address added while the caller is mounted, so a screen
 * that sent the buyer to add one (checkout) can select it on their return.
 */
export function useOnAddressCreated(onCreated: (addressId: string) => void): void {
	const notify = useEffectEvent(onCreated)
	useEffect(() => {
		const listener = (addressId: string) => notify(addressId)
		createdListeners.add(listener)
		return () => {
			createdListeners.delete(listener)
		}
	}, [])
}

export function useSaveAddress() {
	const changed = useAddressesChanged()
	return useMutation({
		scope: { id: 'addresses' },
		mutationFn: ({ id, input }: SaveAddressVariables) =>
			id ? updateAddress(id, input) : createAddress(input),
		onSuccess: (address, { id }) => {
			if (!id) createdListeners.forEach((listener) => listener(address.id))
			return changed()
		},
	})
}

export function useMakeDefaultAddress() {
	const changed = useAddressesChanged()
	return useMutation({
		scope: { id: 'addresses' },
		mutationFn: makeDefaultAddress,
		onSuccess: changed,
	})
}

export function useDeleteAddress() {
	const changed = useAddressesChanged()
	return useMutation({
		scope: { id: 'addresses' },
		mutationFn: deleteAddress,
		onSuccess: changed,
	})
}
