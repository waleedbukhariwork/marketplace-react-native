import { Image, type ImageStyle, type StyleProp } from 'react-native'

import markDark from '@/assets/brand/mark-dark.png'
import markLight from '@/assets/brand/mark-light.png'
import { copy } from '@/i18n'
import { useTheme } from '@/theme'

export interface BrandMarkProps {
	size?: number
	/** Hide from screen readers when the brand name is already spoken nearby. */
	decorative?: boolean
	style?: StyleProp<ImageStyle>
}

/** The Electra logo mark. Source art lives in assets/brand; regenerate with `pnpm brand:build`. */
export function BrandMark({ size = 64, decorative = false, style }: BrandMarkProps) {
	const { scheme } = useTheme()
	return (
		<Image
			source={scheme === 'dark' ? markDark : markLight}
			style={[{ width: size, height: size }, style]}
			accessible={!decorative}
			accessibilityRole={decorative ? undefined : 'image'}
			accessibilityLabel={decorative ? undefined : copy.app.name}
			importantForAccessibility={decorative ? 'no-hide-descendants' : 'auto'}
			testID='brand-mark'
		/>
	)
}
