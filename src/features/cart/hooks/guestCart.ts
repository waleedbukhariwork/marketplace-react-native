import { useSyncExternalStore } from 'react'

import { appConfig } from '@/config/app'
import { deviceKeys, readDeviceValue, writeDeviceValue } from '@/lib/storage/deviceStore'

import { guestCartSchema } from '../schemas/cartSchemas'
import type { GuestCartLine } from '../types'

/*
 * A guest's cart, kept on the device (ids and quantities only; prices always come from
 * `quote_cart`). Moved into the account at sign-in (`useGuestCartMerge`), then cleared.
 */
let lines: readonly GuestCartLine[] = readDeviceValue(deviceKeys.guestCart, guestCartSchema) ?? []
const listeners = new Set<() => void>()

function commit(next: readonly GuestCartLine[]): void {
	lines = next
	writeDeviceValue(deviceKeys.guestCart, next)
	listeners.forEach((listener) => listener())
}

const clampQuantity = (quantity: number) =>
	Math.min(Math.max(Math.trunc(quantity), 0), appConfig.cart.maxQuantity)

/** Adds to a line (creating it). False when the cart already has the most lines allowed. */
export function addGuestLine(variantId: string, quantity: number): boolean {
	const existing = lines.find((line) => line.variantId === variantId)
	if (!existing && lines.length >= appConfig.cart.maxLines) return false
	const next = clampQuantity((existing?.quantity ?? 0) + quantity)
	commit(
		existing
			? lines.map((line) => (line.variantId === variantId ? { ...line, quantity: next } : line))
			: [...lines, { variantId, quantity: next }],
	)
	return true
}

/** 0 removes the line. */
export function setGuestQuantity(variantId: string, quantity: number): void {
	const next = clampQuantity(quantity)
	commit(
		next === 0
			? lines.filter((line) => line.variantId !== variantId)
			: lines.map((line) => (line.variantId === variantId ? { ...line, quantity: next } : line)),
	)
}

export function getGuestCart(): readonly GuestCartLine[] {
	return lines
}

function subscribe(listener: () => void): () => void {
	listeners.add(listener)
	return () => listeners.delete(listener)
}

export function useGuestCart(): readonly GuestCartLine[] {
	return useSyncExternalStore(subscribe, () => lines)
}
