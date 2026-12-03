import { Alert } from 'react-native'

import { copy } from '@/i18n'
import { toAppError } from '@/lib/errors'

/** An add finished after sign-in has no button left to show its error under, so it is an alert. */
export function alertCartError(error: unknown): void {
	Alert.alert(copy.cart.addFailedTitle, toAppError(error).userMessage)
}
