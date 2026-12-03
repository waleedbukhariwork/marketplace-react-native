import { Slot, router } from 'expo-router'
import { act, renderRouter, screen } from 'expo-router/testing-library'
import type * as ReactModule from 'react'
import { Text } from 'react-native'

import { routes } from '@/config/routes'
import { clearGuestCart } from '@/features/cart/hooks/guestCart'
import { clearBrowsingHistory } from '@/features/catalog/hooks/browsingHistory'
import { emitAuthEvent, fakeSession, resetSupabaseMock } from '@/test-utils/supabaseMock'

import type { AppRoute } from '../resolveAppRoute'

// Real layouts under Expo Router's test renderer. Only the route decision is stubbed, so a test
// can flip it; tabs are a slot because there are no native views here.
let mockCurrentRoute: AppRoute = 'loading'
const mockSubscribers = new Set<() => void>()
function setRoute(next: AppRoute) {
	mockCurrentRoute = next
	mockSubscribers.forEach((notify) => notify())
}

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
jest.mock('@/lib/supabase/secureSessionStorage', () =>
	jest.requireActual('@/test-utils/secureStorageMock'),
)
jest.mock('@/features/catalog/hooks/browsingHistory', () => ({ clearBrowsingHistory: jest.fn() }))
jest.mock('@/features/cart/hooks/guestCart', () => ({
	...jest.requireActual('@/features/cart/hooks/guestCart'),
	clearGuestCart: jest.fn(),
}))
jest.mock('@/features/auth/hooks/useAppRoute', () => {
	const { useSyncExternalStore } = jest.requireActual<typeof ReactModule>('react')
	return {
		useAppRoute: () =>
			useSyncExternalStore(
				(notify: () => void) => {
					mockSubscribers.add(notify)
					return () => mockSubscribers.delete(notify)
				},
				() => mockCurrentRoute,
			),
	}
})

const Stub = (label: string) => {
	const StubScreen = () => <Text>{label}</Text>
	return StubScreen
}

// Loaded with the test file rather than inside the first test, which would otherwise pay for it.
/* eslint-disable @typescript-eslint/no-require-imports */
const appRoutes = {
	_layout: require('@/app/_layout'),
	index: require('@/app/index'),
	'(auth)/_layout': require('@/app/(auth)/_layout'),
	'(auth)/sign-in': Stub('sign-in screen'),
	'(auth)/sign-up': Stub('sign-up screen'),
	'(auth)/verify-email': Stub('verify screen'),
	'(auth)/forgot-password': Stub('forgot screen'),
	'(auth)/reset-password': Stub('reset screen'),
	'(recovery)/_layout': require('@/app/(recovery)/_layout'),
	'(recovery)/new-password': Stub('new password screen'),
	'shop/_layout': require('@/app/shop/_layout'),
	'shop/(tabs)/_layout': () => <Slot />,
	'shop/(tabs)/index': Stub('shop home'),
	'shop/(tabs)/account': Stub('account tab'),
	'shop/(tabs)/wishlist': Stub('wishlist tab'),
	'shop/categories': Stub('categories screen'),
	'shop/checkout': Stub('checkout screen'),
	'shop/order-placed/[id]': Stub('order placed screen'),
	'shop/addresses/index': Stub('addresses screen'),
	'shop/addresses/new': Stub('new address screen'),
	'shop/addresses/[id]': Stub('edit address screen'),
	'shop/orders/index': Stub('orders screen'),
	'shop/orders/[id]': Stub('order detail screen'),
	'shop/account/profile': Stub('profile screen'),
	'shop/account/security': Stub('security screen'),
	'shop/account/notifications': Stub('notifications screen'),
	'shop/account/delete': Stub('delete account screen'),
	'vendor/_layout': require('@/app/vendor/_layout'),
	'vendor/index': Stub('vendor home'),
	'account-issue': Stub('account issue'),
	'+not-found': Stub('not found'),
}
/* eslint-enable @typescript-eslint/no-require-imports */

function renderApp(initialUrl = '/') {
	return renderRouter(appRoutes, { initialUrl })
}

beforeEach(() => resetSupabaseMock())

describe('protected navigation', () => {
	it('shows a loading state while auth is resolving', async () => {
		setRoute('loading')
		await renderApp()
		expect(screen.getByTestId('loading-view')).toBeOnTheScreen()
	})

	it('sends signed-out users to the shop', async () => {
		setRoute('guest')
		await renderApp()
		expect(screen).toHavePathname('/shop')
		expect(screen.getByText('shop home')).toBeOnTheScreen()
	})

	it.each([
		'/shop/checkout',
		'/shop/addresses',
		'/shop/orders',
		'/shop/orders/4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c',
		'/shop/account/profile',
		'/shop/account/security',
		'/shop/account/notifications',
		'/shop/account/delete',
	])('keeps guests out of the account-only screen %s', async (path) => {
		setRoute('guest')
		await renderApp(path)
		expect(screen).toHavePathname('/shop')
		expect(screen.queryByText('checkout screen')).toBeNull()
		expect(screen.queryByText('addresses screen')).toBeNull()
		expect(screen.queryByText('orders screen')).toBeNull()
		expect(screen.queryByText('order detail screen')).toBeNull()
		expect(screen.queryByText('profile screen')).toBeNull()
		expect(screen.queryByText('security screen')).toBeNull()
		expect(screen.queryByText('notifications screen')).toBeNull()
		expect(screen.queryByText('delete account screen')).toBeNull()
	})

	it.each(['guest', 'customer'] as const)(
		'opens the wishlist tab and categories for a %s',
		async (route) => {
			setRoute(route)
			await renderApp('/shop/wishlist')
			expect(screen.getByText('wishlist tab')).toBeOnTheScreen()
			await renderApp('/shop/categories')
			expect(screen.getByText('categories screen')).toBeOnTheScreen()
		},
	)

	it.each([
		['/shop/checkout', 'checkout screen'],
		['/shop/orders', 'orders screen'],
		['/shop/orders/4f5a6b7c-8d9e-4f0a-9b1c-2d3e4f5a6b7c', 'order detail screen'],
		['/shop/account/profile', 'profile screen'],
		['/shop/account/security', 'security screen'],
		['/shop/account/notifications', 'notifications screen'],
		['/shop/account/delete', 'delete account screen'],
	])('lets customers open the account-only screen %s', async (path, label) => {
		setRoute('customer')
		await renderApp(path)
		expect(screen).toHavePathname(path)
		expect(screen.getByText(label)).toBeOnTheScreen()
	})

	it.each(['/shop', '/shop/checkout', '/sign-in'])('keeps vendors out of %s', async (path) => {
		setRoute('vendor')
		await renderApp(path)
		expect(screen).toHavePathname('/vendor')
		expect(screen.getByText('vendor home')).toBeOnTheScreen()
	})

	it.each(['customer', 'guest'] as const)('keeps a %s out of the vendor area', async (route) => {
		setRoute(route)
		await renderApp('/vendor')
		expect(screen).toHavePathname('/shop')
		expect(screen.queryByText('vendor home')).toBeNull()
	})

	it('routes users with a missing profile to the account issue screen', async () => {
		setRoute('account_issue')
		await renderApp('/shop')
		expect(screen).toHavePathname('/account-issue')
	})

	it('closes the sign-in modal once signed in and keeps the shop after sign-out', async () => {
		setRoute('guest')
		await renderApp('/sign-in')
		expect(screen).toHavePathname('/sign-in')

		await act(async () => setRoute('customer'))
		expect(screen).toHavePathname('/shop')
		expect(screen.queryByText('sign-in screen')).toBeNull()

		await act(async () => setRoute('guest'))
		expect(screen).toHavePathname('/shop')
	})

	it('opens a cold-start link to sign-in as a modal over the entry route', async () => {
		const warn = jest.spyOn(console, 'warn')
		setRoute('guest')
		const app = await renderApp('/sign-in')

		expect(screen).toHavePathname('/sign-in')
		const rootStack = app.getRouterState()?.routes[0]?.state
		expect(rootStack?.routes.map((route) => route.name)).toEqual(['index', '(auth)'])
		expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('unstable_settings.anchor'))
		warn.mockRestore()
	})

	it('keeps the buyer on the shop while a sign-in resolves its role', async () => {
		setRoute('guest')
		await renderApp('/shop')
		await act(async () => setRoute('resolving'))
		expect(screen).toHavePathname('/shop')
		expect(screen.getByText('shop home')).toBeOnTheScreen()
	})

	it('moves a resolving sign-in to the vendor area once the role is known', async () => {
		setRoute('resolving')
		await renderApp('/shop')
		await act(async () => setRoute('vendor'))
		expect(screen).toHavePathname('/vendor')
	})

	describe('password recovery', () => {
		it('confines a recovery session to choosing a new password', async () => {
			setRoute('recovery')
			await renderApp('/shop/checkout')
			expect(screen).toHavePathname('/new-password')
			expect(screen.queryByText('checkout screen')).toBeNull()
		})

		it.each(['/sign-in', '/shop'])('keeps a recovery session out of %s', async (path) => {
			setRoute('recovery')
			await renderApp(path)
			expect(screen).toHavePathname('/new-password')
		})

		it('moves to step 3 once the code is verified', async () => {
			setRoute('guest')
			await renderApp('/reset-password?email=a%40b.co')
			expect(screen).toHavePathname('/reset-password')

			await act(async () => setRoute('recovery'))
			expect(screen).toHavePathname('/new-password')
		})

		it('lands on the right home once the password is set', async () => {
			setRoute('recovery')
			await renderApp('/new-password')
			await act(async () => setRoute('vendor'))
			expect(screen).toHavePathname('/vendor')
		})

		it('ends signed out in the shop, never inside an account, when recovery is abandoned', async () => {
			setRoute('recovery')
			await renderApp('/new-password')
			await act(async () => setRoute('guest'))
			expect(screen).toHavePathname('/shop')
			expect(screen.queryByText('new password screen')).toBeNull()
		})

		it('waits on a cold start with an unfinished recovery instead of entering the app', async () => {
			setRoute('loading')
			await renderApp('/shop/checkout')
			expect(screen.getByTestId('loading-view')).toBeOnTheScreen()
			expect(screen.queryByText('checkout screen')).toBeNull()
		})

		it('keeps the account tab apart from the settings screens under it', async () => {
			setRoute('customer')
			await renderApp('/shop/account')
			expect(screen.getByText('account tab')).toBeOnTheScreen()
			await renderApp('/shop/account/security')
			expect(screen.getByText('security screen')).toBeOnTheScreen()
		})

		it('lets a customer reset a forgotten password from Security', async () => {
			setRoute('customer')
			await renderApp('/shop/account/security')
			await act(async () => router.push(routes.forgotPassword))
			expect(screen).toHavePathname('/forgot-password')
			await act(async () => router.push(`${routes.resetPassword}?email=a%40b.co`))
			expect(screen).toHavePathname('/reset-password')

			// Verifying hides the account; a wrong code returns to it without closing the modal.
			await act(async () => setRoute('guest'))
			await act(async () => setRoute('customer'))
			expect(screen).toHavePathname('/reset-password')

			await act(async () => setRoute('guest'))
			await act(async () => setRoute('recovery'))
			expect(screen).toHavePathname('/new-password')

			await act(async () => setRoute('customer'))
			expect(screen).toHavePathname('/shop')
			expect(screen.queryByText('new password screen')).toBeNull()
		})

		it('still closes a sign-in opened while already signed in', async () => {
			setRoute('customer')
			await renderApp('/shop/account/security')
			await act(async () => router.push(routes.signIn))
			expect(screen).toHavePathname('/shop/account/security')
			expect(screen.queryByText('sign-in screen')).toBeNull()
		})

		it.each(['guest', 'customer'] as const)(
			'redirects a deep link to step 3 when %s',
			async (route) => {
				setRoute(route)
				await renderApp('/new-password')
				expect(screen).toHavePathname('/shop')
				expect(screen.queryByText('new password screen')).toBeNull()
			},
		)
	})

	it('leaves account deletion for the shop once the session ends', async () => {
		setRoute('customer')
		await renderApp('/shop/account/delete')
		expect(screen.getByText('delete account screen')).toBeOnTheScreen()

		await act(async () => setRoute('guest'))
		expect(screen).toHavePathname('/shop')
		expect(screen.queryByText('delete account screen')).toBeNull()
	})

	it('clears browsing history and device cart lines when a signed-in session ends', async () => {
		setRoute('customer')
		await renderApp('/shop')
		await act(async () => emitAuthEvent('INITIAL_SESSION', fakeSession()))
		expect(clearBrowsingHistory).not.toHaveBeenCalled()
		expect(clearGuestCart).not.toHaveBeenCalled()

		await act(async () => {
			emitAuthEvent('SIGNED_OUT', null)
			setRoute('guest')
		})

		expect(clearBrowsingHistory).toHaveBeenCalledTimes(1)
		expect(clearGuestCart).toHaveBeenCalledTimes(1)
	})
})
