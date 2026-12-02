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
import type { AddressInput, AddressPurpose } from '../types'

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
	/** A new address another screen asked for (`hrefs.newAddress(purpose)`). */
	purpose?: AddressPurpose
}

interface CreatedListener {
	purpose: AddressPurpose
	notify: (addressId: string) => void
}

const createdListeners = new Set<CreatedListener>()

/**
 * Calls `onCreated` with the id of each address added for `purpose` while the caller is mounted,
 * so the screen that sent the buyer to add one (checkout) selects it on their return. Addresses
 * added any other way (Manage addresses) leave the selection alone.
 */
export function useOnAddressCreated(
	purpose: AddressPurpose,
	onCreated: (addressId: string) => void,
): void {
	const notify = useEffectEvent(onCreated)
	useEffect(() => {
		const listener: CreatedListener = { purpose, notify: (addressId) => notify(addressId) }
		createdListeners.add(listener)
		return () => {
			createdListeners.delete(listener)
		}
	}, [purpose])
}

export function useSaveAddress() {
	const changed = useAddressesChanged()
	return useMutation({
		scope: { id: 'addresses' },
		mutationFn: ({ id, input }: SaveAddressVariables) =>
			id ? updateAddress(id, input) : createAddress(input),
		onSuccess: (address, { id, purpose }) => {
			if (!id && purpose) {
				createdListeners.forEach((listener) => {
					if (listener.purpose === purpose) listener.notify(address.id)
				})
			}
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
