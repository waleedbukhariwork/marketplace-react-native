import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { Linking } from 'react-native'

import {
	getNotificationPreferences,
	setNotificationPreference,
} from '@/features/notifications/services/notificationPreferencesService'
import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { NotificationsScreen } from '../NotificationsScreen'

jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({
	...jest.requireActual('@/features/auth/hooks/useCustomerId'),
	useCustomerId: () => 'user-1',
}))
jest.mock('@/features/notifications/services/notificationPreferencesService', () => ({
	getNotificationPreferences: jest.fn(),
	setNotificationPreference: jest.fn(),
}))

const t = copy.notifications
const DEFAULTS = { orderUpdates: true, priceDrops: true, offers: false }
const mockGet = jest.mocked(getNotificationPreferences)
const mockSet = jest.mocked(setNotificationPreference)

const toggle = (label: string) => screen.getByRole('switch', { name: label })

afterEach(() => jest.clearAllMocks())

describe('NotificationsScreen', () => {
	it('shows each choice with its state and says nothing is sent yet', async () => {
		mockGet.mockResolvedValue(DEFAULTS)
		await renderWithQueryClient(<NotificationsScreen />)

		expect(await screen.findByRole('switch', { name: t.topics.orderUpdates.label })).toBeChecked()
		expect(toggle(t.topics.priceDrops.label)).toBeChecked()
		expect(toggle(t.topics.offers.label)).not.toBeChecked()
		expect(toggle(t.topics.offers.label).props.accessibilityHint).toBe(t.topics.offers.description)
		expect(screen.getByText(t.notSentYet)).toBeOnTheScreen()
		expect(screen.getByText(t.ordersAlwaysShown)).toBeOnTheScreen()
	})

	it('saves a change and keeps the switch where the customer put it', async () => {
		mockGet.mockResolvedValue(DEFAULTS)
		mockSet.mockResolvedValue({ ...DEFAULTS, offers: true })
		await renderWithQueryClient(<NotificationsScreen />)

		await fireEvent(
			await screen.findByRole('switch', { name: t.topics.offers.label }),
			'valueChange',
			true,
		)

		expect(mockSet).toHaveBeenCalledWith({ topic: 'offers', enabled: true })
		// Query updates reach the screen through TanStack's notifier, a tick after the press.
		await waitFor(() => expect(toggle(t.topics.offers.label)).toBeChecked())
		expect(screen.queryByRole('alert')).toBeNull()
	})

	it('puts the switch back and explains when a change is refused', async () => {
		mockGet.mockResolvedValue(DEFAULTS)
		mockSet.mockRejectedValue(
			new AppError('offline', { kind: 'network', userMessage: copy.errors.network }),
		)
		await renderWithQueryClient(<NotificationsScreen />)

		await fireEvent(
			await screen.findByRole('switch', { name: t.topics.priceDrops.label }),
			'valueChange',
			false,
		)

		expect(await screen.findByRole('alert')).toHaveTextContent(copy.errors.network)
		expect(toggle(t.topics.priceDrops.label)).toBeChecked()
	})

	it('offers a retry when the choices do not load', async () => {
		mockGet.mockRejectedValue(new AppError('failed', { kind: 'database', userMessage: 'failed' }))
		await renderWithQueryClient(<NotificationsScreen />)

		expect(await screen.findByText(t.loadFailedTitle)).toBeOnTheScreen()
		expect(screen.queryByRole('switch')).toBeNull()
	})

	it('opens the phone settings, and explains when they cannot open', async () => {
		mockGet.mockResolvedValue(DEFAULTS)
		const openSettings = jest.spyOn(Linking, 'openSettings').mockRejectedValueOnce(new Error('no'))
		await renderWithQueryClient(<NotificationsScreen />)

		await fireEvent.press(await screen.findByRole('button', { name: t.phoneSettings.action }))
		await act(async () => undefined)

		expect(openSettings).toHaveBeenCalledTimes(1)
		expect(await screen.findByRole('alert')).toHaveTextContent(t.phoneSettings.failed)
	})
})
