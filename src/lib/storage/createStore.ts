import { useSyncExternalStore } from 'react'
import type { z } from 'zod'

import { readDeviceValue, removeDeviceValue, writeDeviceValue, type DeviceKey } from './deviceStore'

/** A small external store for client-only state, read in components with `useStore`. */
export interface Store<T> {
	get: () => T
	/** Replaces the value (saved first, for a device store) and notifies subscribers. */
	set: (next: T) => void
	/** Back to the initial value; a device store also removes its saved value. */
	clear: () => void
	subscribe: (listener: () => void) => () => void
}

interface Persistence<T> {
	save: (value: T) => void
	remove: () => void
}

function createStore<T>(initial: T, loaded: T, persistence?: Persistence<T>): Store<T> {
	let value = loaded
	const listeners = new Set<() => void>()
	const commit = (next: T) => {
		value = next
		listeners.forEach((listener) => listener())
	}
	return {
		get: () => value,
		set: (next) => {
			if (Object.is(next, value)) return
			persistence?.save(next)
			commit(next)
		},
		clear: () => {
			persistence?.remove()
			commit(initial)
		},
		subscribe: (listener) => {
			listeners.add(listener)
			return () => {
				listeners.delete(listener)
			}
		},
	}
}

/** State for this app session only. */
export function createMemoryStore<T>(initial: T): Store<T> {
	return createStore(initial, initial)
}

/**
 * State kept on the device across launches (`deviceStore`): starts from the saved value when it
 * still matches `schema`, else from `initial`, and saves every change.
 */
export function createDeviceStore<T>(key: DeviceKey, schema: z.ZodType<T>, initial: T): Store<T> {
	return createStore(initial, readDeviceValue(key, schema) ?? initial, {
		save: (value) => writeDeviceValue(key, value),
		remove: () => removeDeviceValue(key),
	})
}

/** The store's value, or the part `select` picks (return a primitive or a stable reference). */
export function useStore<T>(store: Store<T>): T
export function useStore<T, R>(store: Store<T>, select: (value: T) => R): R
export function useStore<T, R>(store: Store<T>, select?: (value: T) => R): T | R {
	return useSyncExternalStore(store.subscribe, () => (select ? select(store.get()) : store.get()))
}
