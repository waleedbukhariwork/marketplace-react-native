import { act, renderHook } from '@testing-library/react-native'

import { useSingleFlight } from '../useSingleFlight'

describe('useSingleFlight', () => {
	it('ignores calls while a task is running, then accepts the next one', async () => {
		const { result } = await renderHook(() => useSingleFlight())
		let finish: () => void = () => {}
		const task = jest.fn(() => new Promise<void>((resolve) => (finish = resolve)))

		result.current(task)
		result.current(task)
		expect(task).toHaveBeenCalledTimes(1)

		await act(async () => finish())
		result.current(task)
		expect(task).toHaveBeenCalledTimes(2)
	})

	it('releases after a failure without an unhandled rejection', async () => {
		const { result } = await renderHook(() => useSingleFlight())
		const failing = jest.fn(() => Promise.reject(new Error('boom')))
		await act(async () => result.current(failing))
		const next = jest.fn(() => Promise.resolve())
		result.current(next)
		expect(next).toHaveBeenCalledTimes(1)
	})
})
