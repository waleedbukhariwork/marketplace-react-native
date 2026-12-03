import type { QueryClient } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react-native'

import { setNotificationPreference } from '@/features/notifications/services/notificationPreferencesService'
import type { NotificationPreferences } from '@/features/notifications/types'
import { AppError } from '@/lib/errors'
import { queryKeys } from '@/lib/query/queryKeys'
import { createTestQueryClient } from '@/test-utils/queryClients'
import { queryClientWrapper } from '@/test-utils/queryClientWrapper'

import { useSetNotificationPreference } from '../useNotificationPreferences'

let mockUserId: string | null = 'user-1'
jest.mock('@/features/auth/hooks/useCustomerId', () => ({
	...jest.requireActual('@/features/auth/hooks/useCustomerId'),
	useCustomerId: () => mockUserId,
}))
jest.mock('@/features/notifications/services/notificationPreferencesService', () => ({
	getNotificationPreferences: jest.fn(() => new Promise(() => {})),
	setNotificationPreference: jest.fn(),
}))

const mockSet = jest.mocked(setNotificationPreference)
const key = queryKeys.notifications.preferences('user-1')
const DEFAULTS: NotificationPreferences = { orderUpdates: true, priceDrops: true, offers: false }
const refused = () => new AppError('refused', { kind: 'validation', userMessage: 'refused' })

let queryClient: QueryClient

async function setup() {
	queryClient = createTestQueryClient()
	queryClient.setQueryData(key, DEFAULTS)
	return renderHook(() => useSetNotificationPreference(), {
		wrapper: queryClientWrapper(queryClient),
	})
}

const shown = () => queryClient.getQueryData<NotificationPreferences>(key)

function deferred() {
	let resolve: (value: NotificationPreferences) => void = () => {}
	let reject: (error: unknown) => void = () => {}
	const promise = new Promise<NotificationPreferences>((res, rej) => {
		resolve = res
		reject = rej
	})
	return { promise, resolve, reject }
}

afterEach(() => {
	mockUserId = 'user-1'
	jest.clearAllMocks()
})

describe('useSetNotificationPreference', () => {
	it('moves the switch at once, before the server answers', async () => {
		mockSet.mockImplementation(() => new Promise(() => {}))
		const { result } = await setup()

		await act(
			async () =>
				void result.current.setPreference({ topic: 'offers', enabled: true }).catch(() => {}),
		)

		expect(shown()).toEqual({ ...DEFAULTS, offers: true })
		expect(mockSet).toHaveBeenCalledWith({ topic: 'offers', enabled: true })
	})

	it('undoes only the refused change, keeping a later one on another switch', async () => {
		const first = deferred()
		mockSet
			.mockImplementationOnce(() => first.promise)
			.mockResolvedValueOnce({ ...DEFAULTS, priceDrops: false })
		const { result } = await setup()

		let failed: Promise<void> = Promise.resolve()
		let succeeded: Promise<void> = Promise.resolve()
		await act(async () => {
			failed = result.current.setPreference({ topic: 'offers', enabled: true })
			succeeded = result.current.setPreference({ topic: 'priceDrops', enabled: false })
		})
		expect(shown()).toEqual({ ...DEFAULTS, offers: true, priceDrops: false })

		await act(async () => {
			first.reject(refused())
			await expect(failed).rejects.toBeInstanceOf(AppError)
			await succeeded
		})

		expect(shown()).toEqual({ ...DEFAULTS, priceDrops: false })
	})

	it('ends in the last choice when an earlier answer arrives late', async () => {
		const first = deferred()
		mockSet
			.mockImplementationOnce(() => first.promise)
			.mockResolvedValueOnce({ ...DEFAULTS, offers: false })
		const { result } = await setup()

		let on: Promise<void> = Promise.resolve()
		let off: Promise<void> = Promise.resolve()
		await act(async () => {
			on = result.current.setPreference({ topic: 'offers', enabled: true })
			off = result.current.setPreference({ topic: 'offers', enabled: false })
		})
		await act(async () => {
			first.resolve({ ...DEFAULTS, offers: true })
			await on
		})
		expect(shown()).toEqual({ ...DEFAULTS, offers: false })

		await act(async () => {
			await off
		})
		expect(shown()).toEqual({ ...DEFAULTS, offers: false })
	})

	it('never writes an answer into the cache after the customer signed out', async () => {
		const pending = deferred()
		mockSet.mockImplementationOnce(() => pending.promise)
		const { result, rerender } = await setup()
		let saving: Promise<void> = Promise.resolve()
		await act(async () => {
			saving = result.current.setPreference({ topic: 'offers', enabled: true })
		})

		mockUserId = null
		queryClient.clear()
		await rerender({})
		await act(async () => {
			pending.resolve({ ...DEFAULTS, offers: true })
			await saving
		})

		expect(shown()).toBeUndefined()
	})

	it('refuses a change without a signed-in customer', async () => {
		mockUserId = null
		const { result } = await setup()

		await expect(
			result.current.setPreference({ topic: 'offers', enabled: true }),
		).rejects.toMatchObject({ kind: 'authentication' })
		expect(mockSet).not.toHaveBeenCalled()
	})
})
