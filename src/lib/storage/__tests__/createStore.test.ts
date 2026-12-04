import { act, renderHook } from '@testing-library/react-native'
import { z } from 'zod'

import { createDeviceStore, createMemoryStore, useStore } from '../createStore'
import { deviceKeys, readDeviceValue, removeDeviceValue, writeDeviceValue } from '../deviceStore'

jest.mock('../deviceStore', () => ({
	...jest.requireActual('../deviceStore'),
	readDeviceValue: jest.fn(() => null),
	writeDeviceValue: jest.fn(),
	removeDeviceValue: jest.fn(),
}))

const key = deviceKeys.recentSearches
const schema = z.array(z.string())

describe('createDeviceStore', () => {
	it('starts from the saved value, or the initial one when nothing valid is saved', () => {
		jest.mocked(readDeviceValue).mockReturnValueOnce(['saved'])
		expect(createDeviceStore(key, schema, []).get()).toEqual(['saved'])
		expect(createDeviceStore(key, schema, ['initial']).get()).toEqual(['initial'])
		expect(readDeviceValue).toHaveBeenCalledWith(key, schema)
	})

	it('saves and announces a change, and ignores setting the same value', () => {
		const store = createDeviceStore<readonly string[]>(key, schema, [])
		const listener = jest.fn()
		store.subscribe(listener)
		const next = ['iphone']

		store.set(next)
		store.set(next)

		expect(store.get()).toBe(next)
		expect(writeDeviceValue).toHaveBeenCalledTimes(1)
		expect(writeDeviceValue).toHaveBeenCalledWith(key, next)
		expect(listener).toHaveBeenCalledTimes(1)
	})

	it('clears back to the initial value and removes the saved one', () => {
		jest.mocked(readDeviceValue).mockReturnValueOnce(['saved'])
		const store = createDeviceStore(key, schema, [])
		store.clear()
		expect(store.get()).toEqual([])
		expect(removeDeviceValue).toHaveBeenCalledWith(key)
	})
})

describe('createMemoryStore', () => {
	it('never touches device storage', () => {
		const store = createMemoryStore(0)
		store.set(1)
		store.clear()
		expect(store.get()).toBe(0)
		expect(writeDeviceValue).not.toHaveBeenCalled()
		expect(removeDeviceValue).not.toHaveBeenCalled()
	})
})

describe('useStore', () => {
	it('re-renders with the value, or the selected part of it', async () => {
		const store = createMemoryStore({ count: 1, label: 'a' })
		const { result } = await renderHook(() => ({
			value: useStore(store),
			count: useStore(store, (state) => state.count),
		}))
		expect(result.current.count).toBe(1)

		await act(async () => store.set({ count: 2, label: 'b' }))

		expect(result.current).toEqual({ value: { count: 2, label: 'b' }, count: 2 })
	})
})
