import { renderHook } from '@testing-library/react-native'

import {
	clearAccountIntent,
	setAccountIntent,
	takeAccountIntent,
} from '@/features/auth/navigation/accountIntent'
import type { AppRoute } from '@/features/auth/navigation/resolveAppRoute'

import { useAccountIntentResume } from '../useAccountIntentResume'

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))

const handlers = { saveToWishlist: jest.fn(), addToCart: jest.fn() }

beforeEach(() => clearAccountIntent())

it('finishes a guest’s add to cart once they are a customer', async () => {
	setAccountIntent({ kind: 'perform', action: { type: 'addToCart', variantId: 'v1' } }, Date.now())
	const { rerender } = await renderHook(
		({ route }: { route: AppRoute }) => useAccountIntentResume(route, handlers),
		{ initialProps: { route: 'guest' } },
	)
	expect(handlers.addToCart).not.toHaveBeenCalled()

	await rerender({ route: 'customer' })

	expect(handlers.addToCart).toHaveBeenCalledWith({ type: 'addToCart', variantId: 'v1' })
	expect(handlers.saveToWishlist).not.toHaveBeenCalled()
})

it('drops the add when the account turns out to be a vendor', async () => {
	setAccountIntent({ kind: 'perform', action: { type: 'addToCart', variantId: 'v1' } }, Date.now())
	const { rerender } = await renderHook(
		({ route }: { route: AppRoute }) => useAccountIntentResume(route, handlers),
		{ initialProps: { route: 'guest' } },
	)

	await rerender({ route: 'vendor' })
	await rerender({ route: 'customer' })

	expect(handlers.addToCart).not.toHaveBeenCalled()
})

it('finishes the action after the sign-in modal, where the route stays guest until it resolves', async () => {
	const { rerender } = await renderHook(
		({ route }: { route: AppRoute }) => useAccountIntentResume(route, handlers),
		{ initialProps: { route: 'guest' } },
	)
	setAccountIntent(
		{ kind: 'perform', action: { type: 'saveToWishlist', productId: 'p1' } },
		Date.now(),
	)

	await rerender({ route: 'guest' })
	await rerender({ route: 'resolving' })
	await rerender({ route: 'customer' })

	expect(handlers.saveToWishlist).toHaveBeenCalledWith({ type: 'saveToWishlist', productId: 'p1' })
})

it('drops an action started while resolving when the sign-in lands on guest', async () => {
	const { rerender } = await renderHook(
		({ route }: { route: AppRoute }) => useAccountIntentResume(route, handlers),
		{ initialProps: { route: 'resolving' } },
	)
	setAccountIntent({ kind: 'perform', action: { type: 'addToCart', variantId: 'v1' } }, Date.now())

	await rerender({ route: 'guest' })
	await rerender({ route: 'resolving' })
	await rerender({ route: 'customer' })

	expect(handlers.addToCart).not.toHaveBeenCalled()
	expect(takeAccountIntent(Date.now())).toBeNull()
})
