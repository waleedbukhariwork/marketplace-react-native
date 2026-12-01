import { Button, InlineMessage } from '@/components/ui'
import { copy } from '@/i18n'

export interface ResendCodeProps {
	onResend: () => void
	isPending: boolean
	isSuccess: boolean
}

export function ResendCode({ onResend, isPending, isSuccess }: ResendCodeProps) {
	return (
		<>
			<InlineMessage tone='success' message={isSuccess ? copy.auth.resendCode.sent : null} />
			<Button
				label={copy.auth.resendCode.action}
				variant='ghost'
				loading={isPending}
				onPress={onResend}
			/>
		</>
	)
}
