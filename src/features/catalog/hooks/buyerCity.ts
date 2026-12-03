import { z } from 'zod'

import { createDeviceStore, useStore } from '@/lib/storage/createStore'
import { deviceKeys } from '@/lib/storage/deviceStore'

// A location preference, not account data: it survives sign-out. Checkout uses the address.
const store = createDeviceStore<string | null>(deviceKeys.buyerCity, z.uuid(), null)

export function setBuyerCityId(cityId: string | null): void {
	store.set(cityId)
}

export function useBuyerCityId(): string | null {
	return useStore(store)
}
