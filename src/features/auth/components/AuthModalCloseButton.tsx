import { IconButton } from '@/components/ui'
import { copy } from '@/i18n'

export interface AuthModalCloseButtonProps {
	onPress: () => void
}

export function AuthModalCloseButton({ onPress }: AuthModalCloseButtonProps) {
	return (
		<IconButton
			icon={{ ios: 'xmark', android: 'close', web: 'close' }}
			accessibilityLabel={copy.common.close}
			onPress={onPress}
		/>
	)
}
