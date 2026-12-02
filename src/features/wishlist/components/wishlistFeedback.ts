import { Alert } from 'react-native'

import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'

/**
 * A heart has no room for an inline message, and the optimistic change was just undone, so a
 * failed save or removal is explained in a native alert.
 */
export function alertWishlistError(error: unknown): void {
	Alert.alert(copy.wishlist.failedTitle, getErrorMessage(error) ?? copy.errors.generic)
}
