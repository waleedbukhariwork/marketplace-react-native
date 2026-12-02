import { useMutation } from '@tanstack/react-query'
import { useCallback } from 'react'

import { appConfig } from '@/config/app'
import { toAppError } from '@/lib/errors'
import { useSingleFlight } from '@/lib/query/useSingleFlight'
import { useCountdown } from '@/lib/time/useCountdown'

import { startCodeCooldown, useCodeCooldown } from './codeCooldowns'
import * as authService from '../services/authService'
import type { CodePurpose } from '../types'

function sendCode(purpose: CodePurpose, email: string): Promise<void> {
	return purpose === 'signup'
		? authService.resendVerificationCode(email)
		: authService.requestPasswordReset({ email })
}

/**
 * Resends an emailed code behind a cooldown that mirrors Supabase's per-user email limit.
 * A server rate limit restarts the cooldown with a longer backoff instead of allowing retries.
 */
export function useCodeResend(purpose: CodePurpose, email: string) {
	const secondsLeft = useCountdown(useCodeCooldown(purpose, email))
	const runOnce = useSingleFlight()

	const { mutateAsync, isPending, isSuccess, error } = useMutation({
		mutationFn: () => sendCode(purpose, email),
		onSuccess: () => startCodeCooldown(purpose, email, appConfig.auth.resendCooldownMs),
		onError: (failure) => {
			if (toAppError(failure).kind === 'rate_limit') {
				startCodeCooldown(purpose, email, appConfig.auth.rateLimitBackoffMs)
			}
		},
	})

	const resend = useCallback(() => {
		if (secondsLeft > 0) return
		runOnce(() => mutateAsync())
	}, [mutateAsync, runOnce, secondsLeft])

	return {
		resend,
		secondsLeft,
		canResend: secondsLeft === 0 && !isPending,
		isPending,
		isSent: isSuccess,
		error,
	}
}
