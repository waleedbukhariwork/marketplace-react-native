import { AccessibilityInfo, StyleSheet } from 'react-native'

import { IconButton } from '@/components/ui'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { useAccountAction } from '@/features/auth/hooks/useRequireAccount'
import { canBrowseShop } from '@/features/auth/navigation/resolveAppRoute'
import { copy, formatMessage } from '@/i18n'
import { radius, useThemedStyles, type Theme } from '@/theme'

import { alertWishlistError } from './wishlistFeedback'
import { useToggleWishlist, useWishlistIds } from '../hooks/useWishlist'

const t = copy.wishlist

export interface WishlistButtonProps {
	product: { id: string; title: string }
	/** `overlay` sits on a product photo and gets its own background. */
	appearance?: 'plain' | 'overlay'
}

/** Optimistic; the server decides. Guests sign in first and the save then finishes by itself. */
export function WishlistButton({ product, appearance = 'plain' }: WishlistButtonProps) {
	const styles = useThemedStyles(createStyles)
	const route = useAppRoute()
	const ids = useWishlistIds()
	const { toggle } = useToggleWishlist()
	const requireAccount = useAccountAction()

	if (!canBrowseShop(route)) return null
	const saved = ids.data?.has(product.id) ?? false

	const change = (save: boolean) => {
		toggle({ productId: product.id, save }).then(
			() => AccessibilityInfo.announceForAccessibility(save ? t.saved : t.removed),
			alertWishlistError,
		)
	}

	return (
		<IconButton
			icon={
				saved
					? { ios: 'heart.fill', android: 'favorite', web: 'favorite' }
					: { ios: 'heart', android: 'favorite_border', web: 'favorite_border' }
			}
			tone={saved ? 'danger' : 'default'}
			accessibilityLabel={formatMessage(saved ? t.remove : t.save, { title: product.title })}
			accessibilityState={{ selected: saved }}
			onPress={() =>
				saved
					? change(false)
					: requireAccount({ type: 'saveToWishlist', productId: product.id }, () => change(true))
			}
			style={appearance === 'overlay' ? styles.overlay : undefined}
		/>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		overlay: { backgroundColor: colors.background, borderRadius: radius.pill },
	})
