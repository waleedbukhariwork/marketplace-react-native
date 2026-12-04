import { useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { BottomBar } from '@/components/shared/BottomBar'
import { QueryStateView } from '@/components/shared/QueryStateView'
import { ScreenHeader } from '@/components/shared/ScreenHeader'
import { AppText, Button, InlineMessage, RowSkeletons } from '@/components/ui'
import { routes } from '@/config/routes'
import { SignInPrompt } from '@/features/auth/components/SignInPrompt'
import { useAppRoute } from '@/features/auth/hooks/useAppRoute'
import { useRequireAccount } from '@/features/auth/hooks/useRequireAccount'
import { BuyerCityPickerSheet } from '@/features/catalog/components/CityPickerSheet'
import { copy, formatMessage, formatMoney } from '@/i18n'
import { getErrorMessage, toAppError } from '@/lib/errors'
import { useRefresh } from '@/lib/query/useRefresh'
import { layout, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { CartEmptyState } from '../components/CartEmptyState'
import { groupByStore } from '../components/cartLabels'
import { CartLineRow } from '../components/CartLineRow'
import { CartSummary } from '../components/CartSummary'
import { useCart, useCartActions } from '../hooks/useCart'

const t = copy.cart
const SKELETON_LINES = 3

/** The cart is account-only: guests are asked to sign in, and a sign-in still resolving waits. */
export function CartScreen() {
	const styles = useThemedStyles(createStyles)
	const route = useAppRoute()
	if (route === 'customer') return <AccountCart />
	return (
		<SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
			<View style={styles.content}>
				<ScreenHeader title={t.title} />
				{route === 'guest' ? (
					<SignInPrompt
						icon={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
						title={t.guestTitle}
						description={t.guestDescription}
					/>
				) : (
					<RowSkeletons count={SKELETON_LINES} />
				)}
			</View>
		</SafeAreaView>
	)
}

function AccountCart() {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const state = useCart()
	const actions = useCartActions()
	const [cityPickerOpen, setCityPickerOpen] = useState(false)
	const [actionError, setActionError] = useState<string | null>(null)
	const requireAccount = useRequireAccount()
	const { refreshing, refresh } = useRefresh(() => state.refetch())

	const changeQuantity = (variantId: string, quantity: number) => {
		setActionError(null)
		actions
			.setQuantity(variantId, quantity)
			.catch((error: unknown) => setActionError(toAppError(error).userMessage))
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
				<QueryStateView
					query={state}
					errorTitle={t.loadFailedTitle}
					showRefreshError={false}
					skeleton={<RowSkeletons count={SKELETON_LINES} />}
				>
					{(loaded) =>
						loaded.lines.length === 0 ? (
							<CartEmptyState />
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
							</>
						)
					}
				</QueryStateView>
			</ScrollView>
			{cart && cart.itemCount > 0 ? (
				<BottomBar>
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
						// An expired session signs in again and still lands on checkout.
						onPress={() => requireAccount(routes.shopCheckout)}
					/>
				</BottomBar>
			) : null}
			{cityPickerOpen ? <BuyerCityPickerSheet onClose={() => setCityPickerOpen(false)} /> : null}
		</SafeAreaView>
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
		group: {
			gap: spacing.xs,
			paddingBottom: spacing.md,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
	})
