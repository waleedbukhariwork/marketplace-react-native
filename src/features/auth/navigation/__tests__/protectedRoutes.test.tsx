import { Slot } from 'expo-router'
import { act, renderRouter, screen } from 'expo-router/testing-library'
import type * as ReactModule from 'react'
import { Text } from 'react-native'

import type { AppRoute } from '../resolveAppRoute'

/**
 * Exercises the real root, shop and auth layouts plus the index redirect with Expo Router's test
 * renderer. Only the route decision is stubbed, through a tiny external store, so a test can flip
 * it and observe the guards react. The native tab bar is replaced by a slot (no native views here).
 */
let mockCurrentRoute: AppRoute = 'loading'
const mockSubscribers = new Set<() => void>()
function setRoute(next: AppRoute) {
	mockCurrentRoute = next
	mockSubscribers.forEach((notify) => notify())
}

jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test-utils/supabaseMock'))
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

function renderApp(initialUrl = '/') {
	/* eslint-disable @typescript-eslint/no-require-imports */
	return renderRouter(
		{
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
			'shop/wishlist': Stub('wishlist screen'),
			'shop/checkout': Stub('checkout screen'),
			'vendor/_layout': require('@/app/vendor/_layout'),
			'vendor/index': Stub('vendor home'),
			'account-issue': Stub('account issue'),
		},
		{ initialUrl },
	)
	/* eslint-enable @typescript-eslint/no-require-imports */
}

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

	it.each(['/shop/checkout', '/shop/wishlist'])(
		'keeps guests out of the account-only screen %s',
		async (path) => {
			setRoute('guest')
			await renderApp(path)
			expect(screen).toHavePathname('/shop')
			expect(screen.queryByText('checkout screen')).toBeNull()
			expect(screen.queryByText('wishlist screen')).toBeNull()
		},
	)

	it('lets customers open account-only screens', async () => {
		setRoute('customer')
		await renderApp('/shop/checkout')
		expect(screen).toHavePathname('/shop/checkout')
		expect(screen.getByText('checkout screen')).toBeOnTheScreen()
	})

	it.each(['/shop', '/shop/checkout', '/sign-in'])('keeps vendors out of %s', async (path) => {
		setRoute('vendor')
		await renderApp(path)
		expect(screen).toHavePathname('/vendor')
		expect(screen.getByText('vendor home')).toBeOnTheScreen()
	})

	it('keeps buyers and guests out of the vendor area', async () => {
		setRoute('customer')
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
})
