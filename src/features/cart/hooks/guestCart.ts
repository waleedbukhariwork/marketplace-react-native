import { appConfig } from '@/config/app'
import { createDeviceStore, useStore } from '@/lib/storage/createStore'
import { deviceKeys } from '@/lib/storage/deviceStore'

import { guestCartSchema } from '../schemas/cartSchemas'
import type { GuestCartLine } from '../types'

// A guest's cart on the device: ids and quantities only, always priced by `quote_cart`.
const store = createDeviceStore<readonly GuestCartLine[]>(deviceKeys.guestCart, guestCartSchema, [])

const clampQuantity = (quantity: number) =>
	Math.min(Math.max(Math.trunc(quantity), 0), appConfig.cart.maxQuantity)

/** Adds to a line (creating it). False when the cart already has the most lines allowed. */
export function addGuestLine(variantId: string, quantity: number): boolean {
	const lines = store.get()
	const existing = lines.find((line) => line.variantId === variantId)
	if (!existing && lines.length >= appConfig.cart.maxLines) return false
	const next = clampQuantity((existing?.quantity ?? 0) + quantity)
	store.set(
		existing
			? lines.map((line) => (line.variantId === variantId ? { ...line, quantity: next } : line))
			: [...lines, { variantId, quantity: next }],
	)
	return true
}

/** 0 removes the line. */
export function setGuestQuantity(variantId: string, quantity: number): void {
	const next = clampQuantity(quantity)
	const lines = store.get()
	store.set(
		next === 0
			? lines.filter((line) => line.variantId !== variantId)
			: lines.map((line) => (line.variantId === variantId ? { ...line, quantity: next } : line)),
	)
}

/** Removes these lines in one write (the ones a merge moved into the account). */
export function removeGuestLines(variantIds: readonly string[]): void {
	const removed = new Set(variantIds)
	const lines = store.get()
	const kept = lines.filter((line) => !removed.has(line.variantId))
	if (kept.length !== lines.length) store.set(kept)
}

/** Empties the device cart (lines left behind when a session ends). */
export function clearGuestCart(): void {
	if (store.get().length > 0) store.clear()
}

export function getGuestCart(): readonly GuestCartLine[] {
	return store.get()
}

export function useGuestCart(): readonly GuestCartLine[] {
	return useStore(store)
}

export function countGuestItems(lines: readonly GuestCartLine[]): number {
	return lines.reduce((total, line) => total + line.quantity, 0)
}
