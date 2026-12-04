import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query'

import { appConfig } from '@/config/app'
import { toAppError, type AppErrorKind } from '@/lib/errors'
import { logger } from '@/lib/logger'

import { queryKeyLabel } from './queryKeys'

const RETRYABLE_KINDS: readonly AppErrorKind[] = ['network', 'timeout', 'rate_limit']
const REPORTABLE_KINDS: readonly AppErrorKind[] = ['unexpected', 'database']

export function shouldRetry(failureCount: number, error: unknown): boolean {
	return (
		failureCount < appConfig.query.maxRetries && RETRYABLE_KINDS.includes(toAppError(error).kind)
	)
}

// Expected failures (wrong password, offline…) are shown to the user, not reported.
function reportUnexpected(error: unknown, request: string): void {
	const appError = toAppError(error)
	if (REPORTABLE_KINDS.includes(appError.kind))
		logger.error('Request failed', appError, { request })
}

export function createQueryClient(): QueryClient {
	return new QueryClient({
		queryCache: new QueryCache({
			onError: (error, query) => reportUnexpected(error, queryKeyLabel(query.queryKey) ?? 'query'),
		}),
		mutationCache: new MutationCache({
			onError: (error, _variables, _onMutateResult, mutation) =>
				reportUnexpected(error, queryKeyLabel(mutation.options.mutationKey) ?? 'mutation'),
		}),
		defaultOptions: {
			queries: { retry: shouldRetry, staleTime: appConfig.query.staleTimeMs },
			// Writes fail fast while offline rather than pausing and silently replaying later.
			mutations: { retry: false, networkMode: 'always' },
		},
	})
}
