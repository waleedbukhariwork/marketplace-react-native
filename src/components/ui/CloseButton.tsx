import { copy } from '@/i18n'

import { IconButton } from './IconButton'

export interface CloseButtonProps {
	onPress: () => void
}

/** The close (✕) action of modals, sheets and native modal headers. */
export function CloseButton({ onPress }: CloseButtonProps) {
	return (
		<IconButton
			icon={{ ios: 'xmark', android: 'close', web: 'close' }}
			accessibilityLabel={copy.common.close}
			onPress={onPress}
		/>
	)
}
