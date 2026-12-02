import { useSyncExternalStore } from 'react'
import { z } from 'zod'

import { deviceKeys, readDeviceValue, writeDeviceValue } from '@/lib/storage/deviceStore'

/*
 * The city the buyer chose for delivery estimates, kept on the device across launches. It is not
 * account data, so it survives sign-out; checkout uses the chosen saved address instead. A
 * stored city that is later withdrawn simply gets no estimate, and the buyer picks another.
 */
let selectedCityId: string | null = readDeviceValue(deviceKeys.buyerCity, z.uuid())
const listeners = new Set<() => void>()

export function setBuyerCityId(cityId: string | null): void {
	if (cityId === selectedCityId) return
	selectedCityId = cityId
	writeDeviceValue(deviceKeys.buyerCity, cityId)
	listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void): () => void {
	listeners.add(notify)
	return () => listeners.delete(notify)
}

export function useBuyerCityId(): string | null {
	return useSyncExternalStore(subscribe, () => selectedCityId)
}
