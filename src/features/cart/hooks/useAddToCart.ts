import { useRef, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useSingleFlight } from '@/lib/query/useSingleFlight'

import { useCartActions } from './useCart'

export interface AddToCartState {
	/** Adds one of the variant, at most once per variant however fast the button is pressed. */
	add: (variantId: string) => void
	adding: boolean
	/** The variant this screen added, so it can offer "View cart" instead of adding again. */
	addedVariantId: string | null
	error: string | null
}

export function useAddToCart(): AddToCartState {
	const actions = useCartActions()
	const runOnce = useSingleFlight()
	// A guest's add completes at once, before the button re-renders, so the single flight alone
	// would let a second tap through: remember what was added synchronously too.
	const added = useRef<string | null>(null)
	const [addedVariantId, setAddedVariantId] = useState<string | null>(null)
	const [adding, setAdding] = useState(false)
	const [error, setError] = useState<string | null>(null)

	const add = (variantId: string) => {
		if (added.current === variantId) return
		runOnce(async () => {
			if (added.current === variantId) return
			setAdding(true)
			setError(null)
			try {
				await actions.add(variantId)
				added.current = variantId
				setAddedVariantId(variantId)
				AccessibilityInfo.announceForAccessibility(copy.cart.added)
			} catch (reason) {
				setError(getErrorMessage(reason) ?? copy.errors.generic)
			} finally {
				setAdding(false)
			}
		})
	}

	return { add, adding, addedVariantId, error }
}
