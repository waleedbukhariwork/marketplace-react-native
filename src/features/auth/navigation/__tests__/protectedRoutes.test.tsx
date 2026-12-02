import { act, renderRouter, screen } from 'expo-router/testing-library'
import type * as ReactModule from 'react'
import { Text } from 'react-native'

import type { AppRoute } from '../resolveAppRoute'

/**
 * Exercises the real root layout + index redirect with Expo Router's test renderer.
 * Only the route decision is stubbed, through a tiny external store, so a test can
 * flip it and observe the guards react.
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
			'(auth)/welcome': Stub('welcome screen'),
			'(auth)/sign-in': Stub('sign-in screen'),
			'(auth)/sign-up': Stub('sign-up screen'),
			'(auth)/verify-email': Stub('verify screen'),
			'(auth)/forgot-password': Stub('forgot screen'),
			'(auth)/reset-password': Stub('reset screen'),
			'(recovery)/_layout': require('@/app/(recovery)/_layout'),
			'(recovery)/new-password': Stub('new password screen'),
			'customer/_layout': require('@/app/customer/_layout'),
			'customer/index': Stub('customer home'),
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

	it('sends signed-out users to the welcome screen', async () => {
		setRoute('auth')
		await renderApp()
		expect(screen).toHavePathname('/welcome')
	})

	it('blocks signed-out users from customer routes', async () => {
		setRoute('auth')
		await renderApp('/customer')
		expect(screen).toHavePathname('/welcome')
		expect(screen.queryByText('customer home')).toBeNull()
	})

	it('keeps vendors out of customer routes', async () => {
		setRoute('vendor')
		await renderApp('/customer')
		expect(screen).toHavePathname('/vendor')
		expect(screen.getByText('vendor home')).toBeOnTheScreen()
	})

	it('moves customers off auth screens', async () => {
		setRoute('customer')
		await renderApp('/sign-in')
		expect(screen).toHavePathname('/customer')
	})

	it('routes users with a missing profile to the account issue screen', async () => {
		setRoute('account_issue')
		await renderApp()
		expect(screen).toHavePathname('/account-issue')
	})

	it('redirects after sign-in and back to welcome after sign-out', async () => {
		setRoute('auth')
		await renderApp('/sign-in')
		expect(screen).toHavePathname('/sign-in')

		await act(async () => setRoute('customer'))
		expect(screen).toHavePathname('/customer')

		await act(async () => setRoute('auth'))
		expect(screen).toHavePathname('/welcome')
	})

	describe('password recovery', () => {
		it('confines a recovery session to choosing a new password', async () => {
			setRoute('recovery')
			await renderApp('/customer')
			expect(screen).toHavePathname('/new-password')
			expect(screen.queryByText('customer home')).toBeNull()
		})

		it('keeps a recovery session out of the other auth screens', async () => {
			setRoute('recovery')
			await renderApp('/sign-in')
			expect(screen).toHavePathname('/new-password')
		})

		it('moves to step 3 once the code is verified', async () => {
			setRoute('auth')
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

		it('ends signed out, never inside the app, when recovery is abandoned', async () => {
			setRoute('recovery')
			await renderApp('/new-password')
			await act(async () => setRoute('auth'))
			expect(screen).toHavePathname('/welcome')
		})

		it('waits on a cold start with an unfinished recovery instead of entering the app', async () => {
			setRoute('loading')
			await renderApp('/customer')
			expect(screen.getByTestId('loading-view')).toBeOnTheScreen()
			expect(screen.queryByText('customer home')).toBeNull()
		})

		it.each([
			['auth', '/welcome'],
			['customer', '/customer'],
		] as const)('redirects a deep link to step 3 when %s', async (route, expected) => {
			setRoute(route)
			await renderApp('/new-password')
			expect(screen).toHavePathname(expected)
			expect(screen.queryByText('new password screen')).toBeNull()
		})
	})
})
