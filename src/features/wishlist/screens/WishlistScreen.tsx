import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { PaginatedList } from '@/components/shared/PaginatedList'
import { ScreenHeader } from '@/components/shared/ScreenHeader'
import { AppText, Button, Column, EmptyState, LoadingView } from '@/components/ui'
import { routes } from '@/config/routes'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { ProductGridSkeleton } from '@/features/catalog/components/ProductGridSkeleton'
import { ProductTile } from '@/features/catalog/components/ProductTile'
import { copy, formatInteger, formatMessage } from '@/i18n'
import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { WishlistButton } from '../components/WishlistButton'
import { alertWishlistError } from '../components/wishlistFeedback'
import { WishlistItemActions } from '../components/WishlistItemActions'
import { priceDropText } from '../components/wishlistLabels'
import { useToggleWishlist, useWishlistIds, useWishlistPage } from '../hooks/useWishlist'
import type { WishlistItem } from '../types'

const t = copy.wishlist
const GRID_COLUMNS = 2

/** A tab every shopper sees; the saved items are RLS-limited to the signed-in customer's rows. */
export function WishlistScreen() {
	const styles = useThemedStyles(createStyles)
	const route = useAppRoute()
	return (
		<SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
			{route === 'guest' ? (
				<GuestWishlist />
			) : route === 'customer' ? (
				<SavedItems />
			) : (
				<LoadingView />
			)}
		</SafeAreaView>
	)
}

function GuestWishlist() {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.padded}>
			<ScreenHeader title={t.title} />
			<EmptyState
				icon={{ ios: 'heart', android: 'favorite_border', web: 'favorite_border' }}
				title={t.guestTitle}
				description={t.guestDescription}
				action={
					<Column gap='sm'>
						<Button label={t.signIn} onPress={() => router.push(routes.signIn)} />
						<Button
							label={t.createAccount}
							variant='secondary'
							onPress={() =>
								router.push({ pathname: routes.signUp, params: { accountType: 'customer' } })
							}
						/>
					</Column>
				}
			/>
		</View>
	)
}

function SavedItems() {
	const styles = useThemedStyles(createStyles)
	const ids = useWishlistIds()
	const items = useWishlistPage()
	const count = ids.data?.size ?? 0

	return (
		<PaginatedList
			query={items}
			numColumns={GRID_COLUMNS}
			errorTitle={t.loadFailedTitle}
			header={
				<View style={styles.header}>
					<ScreenHeader
						title={t.title}
						subtitle={
							count === 0
								? undefined
								: count === 1
									? t.savedCountOne
									: formatMessage(t.savedCount, { count: formatInteger(count) })
						}
					/>
				</View>
			}
			skeleton={<ProductGridSkeleton />}
			empty={{
				icon: { ios: 'heart', android: 'favorite_border', web: 'favorite_border' },
				title: t.emptyTitle,
				description: t.emptyDescription,
				action: <Button label={t.startShopping} onPress={() => router.navigate(routes.shopHome)} />,
			}}
			renderItem={(item) => (
				<View style={styles.cell}>
					<WishlistEntry item={item} />
				</View>
			)}
			contentContainerStyle={styles.list}
		/>
	)
}

function WishlistEntry({ item }: { item: WishlistItem }) {
	const styles = useThemedStyles(createStyles)
	if (!item.product) return <UnavailableEntry productId={item.productId} />
	const product = item.product
	const drop = priceDropText(item)
	return (
		<View style={styles.entry}>
			<ProductTile
				product={product}
				accessory={<WishlistButton product={product} appearance='overlay' />}
			/>
			{drop ? (
				<AppText variant='captionStrong' color='success'>
					{drop}
				</AppText>
			) : null}
			<WishlistItemActions product={product} singleVariantId={item.singleVariantId} />
		</View>
	)
}

function UnavailableEntry({ productId }: { productId: string }) {
	const styles = useThemedStyles(createStyles)
	const { toggle, isPending } = useToggleWishlist()
	return (
		<View style={[styles.entry, styles.unavailable]}>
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
				loading={isPending}
				onPress={() => toggle({ productId, save: false }).catch(alertWishlistError)}
			/>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		padded: { flex: 1, paddingHorizontal: layout.screenPaddingHorizontal },
		header: { paddingHorizontal: spacing.sm, paddingTop: spacing.md },
		list: { paddingHorizontal: spacing.sm },
		cell: { padding: spacing.sm },
		entry: { gap: spacing.xs },
		unavailable: {
			flex: 1,
			justifyContent: 'center',
			padding: spacing.md,
			borderRadius: radius.md,
			backgroundColor: colors.surface,
		},
	})
