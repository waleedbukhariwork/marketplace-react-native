import { fireEvent, screen, waitFor, within } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Linking } from 'react-native'

import type * as AppConfigModule from '@/config/app'
import type { SupportLink } from '@/config/app'
import { hrefs, routes } from '@/config/routes'
import { getLatestActiveOrder, getOrderCounts } from '@/features/orders/services/orderService'
import type { OrderSummary } from '@/features/orders/types'
import { copy, formatMessage } from '@/i18n'
import { AppError } from '@/lib/errors'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { AccountScreen } from '../AccountScreen'

let mockRoute: 'guest' | 'customer' = 'customer'
let mockFullName: string | null = 'Ayesha Khan'
let mockSupportUrls: Record<SupportLink, string | null> = {
	help: null,
	terms: null,
	privacy: null,
	returns: null,
}
const mockSignOut = jest.fn()

jest.mock('expo-constants', () => ({
	__esModule: true,
	default: { expoConfig: { version: '1.0.0' } },
}))
jest.mock('expo-router', () => ({
	router: { push: jest.fn(), navigate: jest.fn() },
	useFocusEffect: jest.fn(),
}))
jest.mock('@/config/app', () => {
	const { appConfig } = jest.requireActual<typeof AppConfigModule>('@/config/app')
	return {
		appConfig: {
			...appConfig,
			support: {
				get urls() {
					return mockSupportUrls
				},
			},
		},
	}
})
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => mockRoute }))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({
	useCustomerId: () => (mockRoute === 'customer' ? 'user-1' : null),
}))
jest.mock('@/features/auth/providers/AuthProvider', () => ({
	useAuth: () => ({ user: { email: 'ayesha@example.com' } }),
}))
jest.mock('@/features/auth/hooks/useOwnProfile', () => ({
	useOwnProfile: () => ({ data: { full_name: mockFullName }, isSuccess: true }),
}))
jest.mock('@/features/auth/hooks/useAuthMutations', () => ({
	useSignOut: () => ({ mutate: mockSignOut, error: null, isPending: false }),
}))
jest.mock('@/features/orders/services/orderService', () => ({
	getLatestActiveOrder: jest.fn(),
	getOrder: jest.fn(),
	getOrderCounts: jest.fn(),
	listOrders: jest.fn(),
}))
jest.mock('@/features/wishlist/hooks/useWishlist', () => ({
	useWishlistIds: () => ({ data: new Set(['p1', 'p2', 'p3']) }),
}))
jest.mock('@/features/catalog/hooks/buyerCity', () => ({
	useBuyerCityId: () => '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f',
	setBuyerCityId: jest.fn(),
}))
jest.mock('@/features/catalog/hooks/useDelivery', () => ({
	useCities: () => ({
		data: [{ id: '7c8d9e0f-1a2b-4c3d-8e4f-5a6b7c8d9e0f', name: 'Lahore', province: 'Punjab' }],
		isSuccess: true,
		status: 'success',
		fetchStatus: 'idle',
	}),
}))

const t = copy.account

const activeOrder: OrderSummary = {
	id: '4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c',
	number: 'EL-7K2M-QX9D',
	status: 'shipped',
	statusGroup: 'on_the_way',
	storeName: 'Tech Hub',
	placedOn: '2026-12-01',
	totalMinor: 6_199_900,
	currency: 'PKR',
	itemCount: 1,
	earliestDate: '2026-12-03',
	latestDate: '2026-12-05',
	firstItem: { title: 'Redmi Note 14', imageSources: null },
}

beforeEach(() => {
	mockRoute = 'customer'
	mockFullName = 'Ayesha Khan'
	mockSupportUrls = { help: null, terms: null, privacy: null, returns: null }
	jest.mocked(getOrderCounts).mockResolvedValue({
		processing: 2,
		on_the_way: 1,
		delivered: 5,
		cancelled: 0,
	})
	jest.mocked(getLatestActiveOrder).mockResolvedValue(activeOrder)
})

afterEach(() => jest.clearAllMocks())

// Waits for the counts and then the latest active order, so no update lands after the test.
async function renderHub() {
	await renderWithQueryClient(<AccountScreen />)
	await screen.findByText(activeOrder.firstItem?.title ?? '')
}

describe('AccountScreen for a customer', () => {
	it('shows who is signed in', async () => {
		await renderHub()

		expect(screen.getByText('AK', { includeHiddenElements: true })).toBeOnTheScreen()
		expect(screen.getByText('Ayesha Khan')).toBeOnTheScreen()
		expect(screen.getByText('ayesha@example.com')).toBeOnTheScreen()
	})

	it('offers to add a name when the profile has none', async () => {
		mockFullName = null
		await renderHub()

		expect(screen.getByText('A', { includeHiddenElements: true })).toBeOnTheScreen()
		await fireEvent.press(screen.getByRole('button', { name: t.addName }))
		expect(router.push).toHaveBeenCalledWith(routes.shopProfile)
	})

	it('counts orders per group and opens the group from its shortcut', async () => {
		await renderHub()

		const processing = await screen.findByRole('button', {
			name: formatMessage(t.shortcutLabel, { label: copy.orders.groups.processing, count: '2' }),
		})
		expect(
			screen.getByRole('button', {
				name: formatMessage(t.shortcutLabelOne, { label: copy.orders.groups.on_the_way }),
			}),
		).toBeOnTheScreen()

		await fireEvent.press(processing)
		expect(router.push).toHaveBeenCalledWith(hrefs.orders('processing'))

		await fireEvent.press(screen.getByRole('button', { name: t.seeAllOrdersLabel }))
		expect(router.push).toHaveBeenCalledWith(routes.shopOrders)
	})

	it('keeps the group shortcuts usable without a loading placeholder when counts fail', async () => {
		jest
			.mocked(getOrderCounts)
			.mockRejectedValue(new AppError('failed', { kind: 'network', userMessage: 'safe message' }))
		await renderWithQueryClient(<AccountScreen />)

		await waitFor(() => expect(getOrderCounts).toHaveBeenCalled())
		await waitFor(() =>
			expect(screen.queryAllByTestId('shimmer', { includeHiddenElements: true })).toHaveLength(0),
		)
		await fireEvent.press(screen.getByRole('button', { name: copy.orders.groups.delivered }))
		expect(router.push).toHaveBeenCalledWith(hrefs.orders('delivered'))
	})

	it('shows the latest order in progress', async () => {
		await renderHub()

		await fireEvent.press(
			await screen.findByRole('button', { name: /^Order EL-7K2M-QX9D from Tech Hub/ }),
		)
		expect(router.push).toHaveBeenCalledWith(hrefs.order(activeOrder.id))
	})

	it('asks for no latest order when nothing is in progress', async () => {
		jest.mocked(getOrderCounts).mockResolvedValue({
			processing: 0,
			on_the_way: 0,
			delivered: 5,
			cancelled: 1,
		})
		await renderWithQueryClient(<AccountScreen />)

		await screen.findByRole('button', {
			name: formatMessage(t.shortcutLabel, { label: copy.orders.groups.delivered, count: '5' }),
		})
		expect(getLatestActiveOrder).not.toHaveBeenCalled()
		expect(screen.queryByText('Redmi Note 14')).toBeNull()
	})

	it('opens each shopping and settings row', async () => {
		await renderHub()

		const rows: [string, string][] = [
			[
				formatMessage(copy.ui.rowWithValue, { label: t.wishlist, value: '3 saved' }),
				routes.shopWishlist,
			],
			[t.addresses, routes.shopAddresses],
			[t.profile, routes.shopProfile],
			[t.security, routes.shopSecurity],
			[t.notifications, routes.shopNotifications],
		]
		for (const [name, route] of rows) {
			await fireEvent.press(screen.getByRole('button', { name }))
			expect(router.push).toHaveBeenLastCalledWith(route)
		}
	})

	it('shows the delivery city and opens the city list outside the scroll view', async () => {
		await renderHub()

		await fireEvent.press(
			screen.getByRole('button', {
				name: formatMessage(copy.ui.rowWithValue, { label: t.deliveryCity, value: 'Lahore' }),
			}),
		)
		const sheetTitle = { name: copy.catalog.product.cityPicker.title }
		expect(screen.getByRole('header', sheetTitle)).toBeOnTheScreen()
		expect(within(screen.getByTestId('screen-scroll')).queryByRole('header', sheetTitle)).toBeNull()
	})

	it('hides Help & legal until its pages are configured', async () => {
		await renderHub()
		expect(screen.queryByRole('header', { name: t.help.title })).toBeNull()
		expect(screen.getByText(formatMessage(t.version, { version: '1.0.0' }))).toBeOnTheScreen()
	})

	it('lists only the configured pages and says when one does not open', async () => {
		mockSupportUrls = { ...mockSupportUrls, terms: 'https://example.com/terms' }
		const openURL = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('no browser'))
		await renderHub()

		expect(screen.getByRole('header', { name: t.help.title })).toBeOnTheScreen()
		expect(screen.queryByRole('link', { name: t.help.help })).toBeNull()
		await fireEvent.press(screen.getByRole('link', { name: t.help.terms }))

		expect(openURL).toHaveBeenCalledWith('https://example.com/terms')
		expect(await screen.findByText(t.help.openFailed)).toBeOnTheScreen()
	})

	it('signs out', async () => {
		await renderHub()
		await fireEvent.press(screen.getByRole('button', { name: copy.common.signOut }))
		expect(mockSignOut).toHaveBeenCalledTimes(1)
	})
})

describe('AccountScreen for a guest', () => {
	beforeEach(() => {
		mockRoute = 'guest'
	})

	it('offers to sign in or create an account, without asking for account data', async () => {
		await renderWithQueryClient(<AccountScreen />)

		await fireEvent.press(screen.getByRole('button', { name: t.signIn }))
		expect(router.push).toHaveBeenLastCalledWith(routes.signIn)
		await fireEvent.press(screen.getByRole('button', { name: t.createAccount }))
		expect(router.push).toHaveBeenLastCalledWith({
			pathname: routes.signUp,
			params: { accountType: 'customer' },
		})
		expect(screen.getByRole('header', { name: t.guestTitle })).toBeOnTheScreen()
		expect(screen.queryByRole('button', { name: copy.common.signOut })).toBeNull()
		expect(getOrderCounts).not.toHaveBeenCalled()
	})

	it('shows no account settings to a guest', async () => {
		await renderWithQueryClient(<AccountScreen />)

		expect(screen.queryByText(t.settings)).toBeNull()
		expect(screen.queryByText(t.deliveryCity)).toBeNull()
	})

	it('shows the configured help pages and nothing to sell from here', async () => {
		mockSupportUrls = { ...mockSupportUrls, help: 'https://example.com/help' }
		await renderWithQueryClient(<AccountScreen />)

		const help = screen.getByRole('link', { name: t.help.help })
		expect(within(help).getByText(t.help.help)).toBeOnTheScreen()
		// Sellers pick their account type on the sign-up screen.
		expect(screen.queryByText('Sell on Electra')).toBeNull()
	})
})
