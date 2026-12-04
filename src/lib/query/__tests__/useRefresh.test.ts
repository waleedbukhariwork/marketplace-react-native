import { onlineManager } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'

import { useRefresh } from '../useRefresh'

afterEach(() => onlineManager.setOnline(true))

describe('useRefresh', () => {
	it('shows refreshing until the refetch settles', async () => {
		let finish: () => void = () => {}
		const refetch = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)))
		const { result } = await renderHook(() => useRefresh(refetch))

		let done: Promise<void> = Promise.resolve()
		await act(async () => {
			done = result.current.refresh()
		})
		expect(result.current.refreshing).toBe(true)

		await act(async () => {
			finish()
			await done
		})
		expect(refetch).toHaveBeenCalledTimes(1)
		expect(result.current.refreshing).toBe(false)
	})

	it('does nothing offline, so the spinner never hangs', async () => {
		onlineManager.setOnline(false)
		const refetch = jest.fn(() => Promise.resolve())
		const { result } = await renderHook(() => useRefresh(refetch))

		await act(() => result.current.refresh())

		expect(refetch).not.toHaveBeenCalled()
		expect(result.current.refreshing).toBe(false)
	})

	it('ends refreshing when the refetch fails', async () => {
		const refetch = jest.fn(() => Promise.reject(new Error('failed')))
		const { result } = await renderHook(() => useRefresh(refetch))

		await act(() => result.current.refresh().catch(() => {}))

		expect(result.current.refreshing).toBe(false)
	})
})
