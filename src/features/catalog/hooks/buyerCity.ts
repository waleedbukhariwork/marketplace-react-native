import { z } from 'zod'

import { createDeviceStore, useStore } from '@/lib/storage/createStore'
import { deviceKeys } from '@/lib/storage/deviceStore'

/*
 * The city the buyer chose for delivery estimates, kept on the device across launches. It is not
 * account data, so it survives sign-out; checkout uses the chosen saved address instead. A
 * stored city that is later withdrawn simply gets no estimate, and the buyer picks another.
 */
const store = createDeviceStore<string | null>(deviceKeys.buyerCity, z.uuid(), null)

export function setBuyerCityId(cityId: string | null): void {
	store.set(cityId)
}

export function useBuyerCityId(): string | null {
	return useStore(store)
}
