import { copy } from '@/i18n'

import { Button } from './Button'
import { EmptyState } from './EmptyState'

export interface ErrorStateProps {
	title?: string
	message: string
	onRetry?: () => void
	isRetrying?: boolean
}

export function ErrorState({
	title = copy.common.somethingWentWrong,
	message,
	onRetry,
	isRetrying,
}: ErrorStateProps) {
	return (
		<EmptyState
			icon={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
			title={title}
			description={message}
			action={
				onRetry ? (
					<Button label={copy.common.tryAgain} loading={isRetrying} onPress={onRetry} />
				) : undefined
			}
		/>
	)
}
