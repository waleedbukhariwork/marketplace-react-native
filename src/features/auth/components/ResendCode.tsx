import { Button, InlineMessage } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { formatCountdown } from '@/lib/time/useCountdown'

import { useCodeResend } from '../hooks/useCodeResend'
import type { CodePurpose } from '../types'

const t = copy.auth.resendCode

export interface ResendCodeProps {
	purpose: CodePurpose
	email: string
}

export function ResendCode({ purpose, email }: ResendCodeProps) {
	const { resend, secondsLeft, canResend, isPending, isSent, error } = useCodeResend(purpose, email)
	const coolingDown = secondsLeft > 0

	return (
		<>
			<InlineMessage message={getErrorMessage(error)} testID='resend-error' />
			<InlineMessage tone='success' message={isSent ? t.sent : null} />
			{/* No live region: the label is read when focused, so the countdown never floods a screen reader. */}
			<Button
				label={
					coolingDown
						? formatMessage(t.countdown, { time: formatCountdown(secondsLeft) })
						: t.action
				}
				accessibilityLabel={
					coolingDown ? formatMessage(t.countdownDescription, { seconds: secondsLeft }) : undefined
				}
				variant='ghost'
				loading={isPending}
				disabled={!canResend}
				onPress={resend}
			/>
		</>
	)
}
