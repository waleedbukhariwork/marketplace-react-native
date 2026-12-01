import type { ErrorBoundaryProps } from 'expo-router'
import { useEffect } from 'react'

import { ErrorState, Screen } from '@/components/ui'
import { copy } from '@/i18n'
import { logger } from '@/lib/logger'

export function RootErrorBoundary({ error, retry }: ErrorBoundaryProps) {
	useEffect(() => {
		logger.error('Unhandled render error', error)
	}, [error])

	return (
		<Screen>
			<ErrorState message={copy.common.unexpectedError} onRetry={() => void retry()} />
		</Screen>
	)
}
