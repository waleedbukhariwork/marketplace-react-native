import { router } from 'expo-router'
import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { QueryStateView } from '@/components/shared/QueryStateView'
import { ScreenHeader } from '@/components/shared/ScreenHeader'
import { AppText, Button, EmptyState, InlineMessage, Skeleton } from '@/components/ui'
import { routes } from '@/config/routes'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { useRequireAccount } from '@/features/auth/hooks/useRequireAccount'
import { CityPickerSheet } from '@/features/catalog/components/CityPickerSheet'
import { setBuyerCityId, useBuyerCityId } from '@/features/catalog/hooks/buyerCity'
import { useCities } from '@/features/catalog/hooks/useDelivery'
import { copy, formatMessage, formatMoney } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useRefresh } from '@/lib/query/useRefresh'
import { layout, radius, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { groupByStore } from '../components/cartLabels'
import { CartLineRow } from '../components/CartLineRow'
import { CartSummary } from '../components/CartSummary'
import { useGuestCartMergeState, type GuestCartMergeState } from '../hooks/guestCartMerge'
import { useCart, useCartActions } from '../hooks/useCart'

const t = copy.cart
const SKELETON_LINES = 3

export function CartScreen() {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const route = useAppRoute()
	const state = useCart()
	const actions = useCartActions()
	const merge = useGuestCartMergeState()
	const cityId = useBuyerCityId()
	const [cityPickerOpen, setCityPickerOpen] = useState(false)
	const cities = useCities({ enabled: cityPickerOpen })
	const [actionError, setActionError] = useState<string | null>(null)
	const requireAccount = useRequireAccount()
	const { refreshing, refresh } = useRefresh(() => {
		merge.retry()
		return state.refetch()
	})

	const changeQuantity = (variantId: string, quantity: number) => {
		setActionError(null)
		actions
			.setQuantity(variantId, quantity)
			.catch((error: unknown) => setActionError(getErrorMessage(error) ?? copy.errors.generic))
	}

	const cart = state.data

	return (
		<SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
			<ScrollView
				contentContainerStyle={styles.content}
				refreshControl={
					<RefreshControl
						refreshing={refreshing}
						onRefresh={() => void refresh()}
						tintColor={colors.primary}
					/>
				}
			>
				<ScreenHeader title={t.title} />
				<MergeNotice merge={merge} />
				<QueryStateView
					query={state}
					errorTitle={t.loadFailedTitle}
					showRefreshError={false}
					skeleton={
						<View style={styles.section}>
							{Array.from({ length: SKELETON_LINES }, (_, index) => (
								<Skeleton key={index} height={layout.railTileWidth / 2} radius='md' />
							))}
						</View>
					}
				>
					{(loaded) =>
						loaded.lines.length === 0 ? (
							merge.waitingCount > 0 ? null : (
								<EmptyState
									icon={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
									title={t.emptyTitle}
									description={t.emptyDescription}
									action={
										<Button
											label={t.startShopping}
											onPress={() => router.navigate(routes.shopHome)}
										/>
									}
								/>
							)
						) : (
							<>
								<InlineMessage
									message={
										actionError ?? getErrorMessage(state.isRefetchError ? state.error : null)
									}
								/>
								{groupByStore(loaded.lines).map((group) => (
									<View key={group.key} style={styles.group}>
										<AppText variant='label' color='textSecondary' accessibilityRole='header'>
											{group.storeName
												? formatMessage(t.soldBy, { store: group.storeName })
												: t.unavailableTitle}
										</AppText>
										{group.lines.map((line) => (
											<CartLineRow
												key={line.variantId}
												line={line}
												currency={loaded.currency}
												disabled={actions.isUpdating}
												onChangeQuantity={(quantity) => changeQuantity(line.variantId, quantity)}
											/>
										))}
									</View>
								))}
								<CartSummary
									cart={loaded}
									isUpdating={actions.isUpdating}
									onChooseCity={() => setCityPickerOpen(true)}
								/>
								{route === 'guest' ? (
									<AppText variant='caption' color='textSecondary'>
										{t.guestNote}
									</AppText>
								) : null}
							</>
						)
					}
				</QueryStateView>
			</ScrollView>
			{cart && cart.itemCount > 0 ? (
				<View style={styles.footer}>
					<Button
						label={t.checkout}
						accessibilityLabel={
							cart.totalMinor !== null && !actions.isUpdating
								? formatMessage(t.checkoutWithTotal, {
										total: formatMoney(cart.totalMinor, cart.currency),
									})
								: undefined
						}
						disabled={actions.isUpdating}
						// Guests sign in first and land on checkout; their device cart joins the account.
						onPress={() => requireAccount(routes.shopCheckout)}
					/>
				</View>
			) : null}
			{cityPickerOpen ? (
				<CityPickerSheet
					cities={cities}
					selectedId={cityId}
					onClose={() => setCityPickerOpen(false)}
					onSelect={(city) => {
						setBuyerCityId(city.id)
						setCityPickerOpen(false)
					}}
				/>
			) : null}
		</SafeAreaView>
	)
}

/** Items a guest added before signing in, while they are on their way into the account. */
function MergeNotice({ merge }: { merge: GuestCartMergeState }) {
	const styles = useThemedStyles(createStyles)
	if (merge.waitingCount === 0) return null
	return (
		<View style={styles.notice}>
			<AppText
				variant='callout'
				accessibilityRole={merge.failed ? 'alert' : undefined}
				accessibilityLiveRegion='polite'
			>
				{merge.failed ? t.mergeFailed : t.mergePending}
			</AppText>
			{merge.failed ? (
				<Button
					label={copy.common.tryAgain}
					variant='secondary'
					fullWidth={false}
					onPress={merge.retry}
				/>
			) : null}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		content: {
			gap: spacing.lg,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingBottom: spacing.xxl,
		},
		section: { gap: spacing.md },
		notice: {
			gap: spacing.sm,
			alignItems: 'flex-start',
			padding: spacing.lg,
			borderRadius: radius.md,
			backgroundColor: colors.warningSubtle,
		},
		footer: {
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.md,
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: colors.border,
			backgroundColor: colors.background,
		},
		group: {
			gap: spacing.xs,
			paddingBottom: spacing.md,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
	})
