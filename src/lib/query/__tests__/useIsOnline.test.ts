import { renderHook } from '@testing-library/react-native'
import type * as ReactModule from 'react'
import { useSyncExternalStore } from 'react'

import { useIsOnline } from '../useIsOnline'

jest.mock('react', () => {
	const actual = jest.requireActual<typeof ReactModule>('react')
	return { ...actual, useSyncExternalStore: jest.fn(actual.useSyncExternalStore) }
})

describe('useIsOnline', () => {
	it('gives server rendering (web) a snapshot that assumes online', async () => {
		await renderHook(() => useIsOnline())
		const getServerSnapshot = jest.mocked(useSyncExternalStore).mock.calls[0]?.[2]
		expect(getServerSnapshot).toBeInstanceOf(Function)
		expect(getServerSnapshot?.()).toBe(true)
	})
})
