import { Stack, router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { PaginatedList } from '@/components/shared/PaginatedList'
import { AppText, Button } from '@/components/ui'
import { hrefs, routes } from '@/config/routes'
import { ProductGridSkeleton } from '@/features/catalog/components/ProductGridSkeleton'
import { ProductTile } from '@/features/catalog/components/ProductTile'
import { copy } from '@/i18n'
import { radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { WishlistButton } from '../components/WishlistButton'
import { alertWishlistError } from '../components/wishlistFeedback'
import { priceDropText } from '../components/wishlistLabels'
import { useToggleWishlist, useWishlistPage } from '../hooks/useWishlist'
import type { WishlistItem } from '../types'

const t = copy.wishlist
const GRID_COLUMNS = 2

/** Account-only (guarded in the shop layout); the data is RLS-limited to the caller's rows. */
export function WishlistScreen() {
	const insets = useSafeAreaInsets()
	const page = useWishlistPage()

	return (
		<View style={styles.root}>
			<Stack.Screen options={{ title: t.title }} />
			<PaginatedList
				query={page}
				mode='infinite'
				numColumns={GRID_COLUMNS}
				errorTitle={t.loadFailedTitle}
				skeleton={<ProductGridSkeleton />}
				empty={{
					icon: { ios: 'heart', android: 'favorite_border', web: 'favorite_border' },
					title: t.emptyTitle,
					description: t.emptyDescription,
					action: (
						<Button label={t.startShopping} onPress={() => router.navigate(routes.shopHome)} />
					),
				}}
				renderItem={(item) => (
					<View style={styles.cell}>
						<WishlistEntry item={item} />
					</View>
				)}
				contentContainerStyle={{ paddingHorizontal: spacing.sm, paddingBottom: insets.bottom }}
			/>
		</View>
	)
}

function WishlistEntry({ item }: { item: WishlistItem }) {
	if (!item.product) return <UnavailableEntry productId={item.productId} />
	const product = item.product
	const drop = priceDropText(item)
	return (
		<View style={styles.entry}>
			<ProductTile
				product={product}
				onPress={() => router.push(hrefs.product(product.slug))}
				accessory={<WishlistButton product={product} appearance='overlay' />}
			/>
			{drop ? (
				<AppText variant='captionStrong' color='success'>
					{drop}
				</AppText>
			) : null}
		</View>
	)
}

function UnavailableEntry({ productId }: { productId: string }) {
	const themed = useThemedStyles(createStyles)
	const toggle = useToggleWishlist()
	return (
		<View style={[styles.entry, themed.unavailable]}>
			<AppText variant='callout' accessibilityRole='header'>
				{t.unavailableTitle}
			</AppText>
			<AppText variant='caption' color='textSecondary'>
				{t.unavailableDescription}
			</AppText>
			<Button
				label={t.removeUnavailable}
				accessibilityLabel={t.removeUnavailableLabel}
				variant='secondary'
				loading={toggle.isPending}
				onPress={() => toggle.mutateAsync({ productId, save: false }).catch(alertWishlistError)}
			/>
		</View>
	)
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	cell: { padding: spacing.sm },
	entry: { gap: spacing.xs },
})

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		unavailable: {
			flex: 1,
			justifyContent: 'center',
			padding: spacing.md,
			borderRadius: radius.md,
			backgroundColor: colors.surface,
		},
	})
