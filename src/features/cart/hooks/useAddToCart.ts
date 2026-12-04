import { useState } from 'react'
import { AccessibilityInfo } from 'react-native'

import { useAccountAction } from '@/features/auth/hooks/useRequireAccount'
import { copy } from '@/i18n'
import { toAppError } from '@/lib/errors'
import { useSingleFlight } from '@/lib/query/useSingleFlight'

import { useCartActions, useCartVariantIds } from './useCart'

export interface AddToCartState {
	/**
	 * Adds one of the variant to the account cart, once however fast the button is pressed.
	 * Guests sign in first and the add then finishes by itself.
	 */
	add: (variantId: string) => void
	adding: boolean
	/** The account cart holds the variant (server truth), so the screen offers "View cart". */
	isInCart: (variantId: string) => boolean
	error: string | null
}

export interface AddToCartOptions {
	/** Receives a failed add instead of `error`, for screens with no room to show it inline. */
	onError?: (error: unknown) => void
}

export function useAddToCart({ onError }: AddToCartOptions = {}): AddToCartState {
	const actions = useCartActions()
	const cartVariantIds = useCartVariantIds()
	const requireAccount = useAccountAction()
	const runOnce = useSingleFlight()
	const [adding, setAdding] = useState(false)
	const [error, setError] = useState<string | null>(null)

	const send = (variantId: string) => {
		runOnce(async () => {
			setAdding(true)
			setError(null)
			try {
				await actions.add(variantId)
				AccessibilityInfo.announceForAccessibility(copy.cart.added)
			} catch (reason) {
				if (onError) onError(reason)
				else setError(toAppError(reason).userMessage)
			} finally {
				setAdding(false)
			}
		})
	}

	return {
		add: (variantId) => requireAccount({ type: 'addToCart', variantId }, () => send(variantId)),
		adding,
		isInCart: (variantId) => cartVariantIds.has(variantId),
		error,
	}
}
