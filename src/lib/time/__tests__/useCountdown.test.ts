import { act, renderHook } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'

import { formatCountdown, secondsLeft, useCountdown, type CountdownWindow } from '../useCountdown'

const T0 = Date.UTC(2026, 0, 1, 12, 0, 0)

let appStateListeners: ((state: AppStateStatus) => void)[] = []
const removeListener = jest.fn()

beforeEach(() => {
	jest.useFakeTimers({ now: T0 })
	appStateListeners = []
	jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => {
		appStateListeners.push(listener)
		return { remove: removeListener }
	})
})

afterEach(() => {
	jest.restoreAllMocks()
	jest.useRealTimers()
})

const windowOf = (seconds: number, startedAt = T0): CountdownWindow => ({
	startedAt,
	endsAt: startedAt + seconds * 1000,
})

describe('formatCountdown', () => {
	it.each([
		[0, '0:00'],
		[9, '0:09'],
		[42, '0:42'],
		[60, '1:00'],
		[300, '5:00'],
	])('%i → %s', (seconds, text) => expect(formatCountdown(seconds)).toBe(text))
})

describe('secondsLeft', () => {
	it('rounds partial seconds up and never goes negative', () => {
		expect(secondsLeft(windowOf(60), T0 + 500)).toBe(60)
		expect(secondsLeft(windowOf(60), T0 + 60_000)).toBe(0)
		expect(secondsLeft(windowOf(60), T0 + 90_000)).toBe(0)
		expect(secondsLeft(null, T0)).toBe(0)
	})
})

describe('useCountdown', () => {
	it('counts down once per second and stops at zero', async () => {
		const { result } = await renderHook(() => useCountdown(windowOf(3)))
		expect(result.current).toBe(3)

		await act(async () => jest.advanceTimersByTime(1000))
		expect(result.current).toBe(2)

		await act(async () => jest.advanceTimersByTime(1000))
		await act(async () => jest.advanceTimersByTime(1000))
		expect(result.current).toBe(0)

		await act(async () => jest.advanceTimersByTime(5000))
		expect(result.current).toBe(0)
	})

	it('is derived from the clock, so time spent in the background is not lost', async () => {
		const { result } = await renderHook(() => useCountdown(windowOf(60)))
		// Backgrounded: JS timers stop, the wall clock does not.
		jest.setSystemTime(T0 + 42_000)
		await act(async () => appStateListeners.forEach((listener) => listener('active')))
		expect(result.current).toBe(18)
	})

	it('picks up an existing window on remount', async () => {
		const span = windowOf(60)
		const first = await renderHook(() => useCountdown(span))
		await first.unmount()
		jest.setSystemTime(T0 + 30_000)
		const { result } = await renderHook(() => useCountdown(span))
		expect(result.current).toBe(30)
	})

	it('shows a new window in full from its first render', async () => {
		const { result, rerender } = await renderHook(
			({ span }: { span: CountdownWindow | null }) => useCountdown(span),
			{ initialProps: { span: null } },
		)
		expect(result.current).toBe(0)
		jest.setSystemTime(T0 + 120_000)
		await rerender({ span: windowOf(60, T0 + 120_000) })
		expect(result.current).toBe(60)
	})

	it('runs a single timer and cleans up on unmount', async () => {
		const setTimeoutSpy = jest.spyOn(globalThis, 'setTimeout')
		const clearTimeoutSpy = jest.spyOn(globalThis, 'clearTimeout')
		const { unmount } = await renderHook(() => useCountdown(windowOf(60)))
		const ownTimers = setTimeoutSpy.mock.calls.filter(([, delay]) => delay === 1000)
		expect(ownTimers).toHaveLength(1)
		expect(appStateListeners).toHaveLength(1)

		await unmount()
		expect(clearTimeoutSpy).toHaveBeenCalled()
		expect(removeListener).toHaveBeenCalledTimes(1)
	})

	it('does nothing without a window', async () => {
		const setTimeoutSpy = jest.spyOn(globalThis, 'setTimeout')
		await renderHook(() => useCountdown(null))
		expect(setTimeoutSpy.mock.calls.filter(([, delay]) => delay === 1000)).toHaveLength(0)
		expect(appStateListeners).toHaveLength(0)
	})
})
