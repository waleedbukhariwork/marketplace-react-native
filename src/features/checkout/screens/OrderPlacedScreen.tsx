import { Stack, router, useLocalSearchParams } from 'expo-router'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { z } from 'zod'

import { QueryStateView } from '@/components/shared/QueryStateView'
import { AmountRow, AppText, Button, Column, EmptyState, Screen } from '@/components/ui'
import { hrefs, routes } from '@/config/routes'
import { addressLine } from '@/features/addresses/components/addressLabels'
import { OrderSkeleton } from '@/features/orders/components/OrderSkeleton'
import { copy, formatDateRange, formatMessage, formatMoney } from '@/i18n'
import { layout, radius, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { arrivalText } from '../components/checkoutLabels'
import { usePlacedCheckout } from '../hooks/useCheckout'
import type { PlacedCheckout } from '../types'

const t = copy.orderPlaced

/**
 * Confirmation after placing an order. Shows the `place_order` result straight from the cache,
 * and loads it by id (RLS-limited) after a reload or deep link.
 */
export function OrderPlacedScreen() {
	const params = useLocalSearchParams<{ id?: string }>()
	const checkoutId = z.uuid().safeParse(params.id).data ?? null
	const placed = usePlacedCheckout(checkoutId)

	return (
		<>
			<Stack.Screen options={{ title: t.title, headerBackVisible: false, gestureEnabled: false }} />
			{checkoutId === null ? (
				<OrderNotFound />
			) : (
				<QueryStateView
					query={placed}
					errorTitle={t.loadFailedTitle}
					showRefreshError={false}
					skeleton={<OrderSkeleton />}
				>
					{(checkout) => (checkout ? <Confirmation checkout={checkout} /> : <OrderNotFound />)}
				</QueryStateView>
			)}
		</>
	)
}

function OrderNotFound() {
	return (
		<EmptyState
			icon={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}
			title={t.notFoundTitle}
			description={t.notFoundDescription}
			action={
				<Button label={t.continueShopping} onPress={() => router.navigate(routes.shopHome)} />
			}
		/>
	)
}

function Confirmation({ checkout }: { checkout: PlacedCheckout }) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const money = (minor: number) => formatMoney(minor, checkout.currency)
	const { orders } = checkout
	// ISO dates compare correctly as strings.
	const earliest = orders.reduce(
		(min, order) => (order.earliestDate < min ? order.earliestDate : min),
		orders[0]?.earliestDate ?? '',
	)
	const latest = orders.reduce(
		(max, order) => (order.latestDate > max ? order.latestDate : max),
		orders[0]?.latestDate ?? '',
	)
	const dates = earliest && latest ? formatDateRange(earliest, latest) : null
	const onlyOrder = orders.length === 1 ? orders[0] : undefined

	return (
		<Screen
			scroll
			edges={['bottom', 'left', 'right']}
			footer={
				<Column gap='sm'>
					<Button label={t.continueShopping} onPress={() => router.navigate(routes.shopHome)} />
					{/* One order opens itself; several open the history, where they are the newest. */}
					<Button
						label={onlyOrder ? t.viewOrder : t.viewOrders}
						variant='secondary'
						onPress={() => router.push(onlyOrder ? hrefs.order(onlyOrder.id) : routes.shopOrders)}
					/>
				</Column>
			}
		>
			<Column gap='xl' style={styles.content}>
				{/* Only the title is the header: each order number stays its own selectable element. */}
				<View style={styles.hero}>
					<View accessibilityElementsHidden importantForAccessibility='no-hide-descendants'>
						<SymbolView
							name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
							size={layout.iconSize.xl}
							tintColor={colors.success}
						/>
					</View>
					<AppText variant='title' align='center' accessibilityRole='header'>
						{t.title}
					</AppText>
					{orders.map((order) => (
						<AppText key={order.id} variant='bodyStrong' align='center' selectable>
							{formatMessage(t.orderNumber, { number: order.number })}
						</AppText>
					))}
				</View>

				<View style={styles.card}>
					<Fact icon={{ ios: 'shippingbox', android: 'local_shipping', web: 'local_shipping' }}>
						{dates ? (
							<AppText variant='bodyStrong'>
								{orders.length === 1
									? formatMessage(t.arrivingOne, { dates })
									: formatMessage(t.arrivingMany, { count: orders.length, dates })}
							</AppText>
						) : null}
						<AppText variant='callout' color='textSecondary'>
							{formatMessage(t.deliverTo, { address: addressLine(checkout.address) })}
						</AppText>
					</Fact>
					<Fact icon={{ ios: 'banknote', android: 'payments', web: 'payments' }}>
						<AppText variant='bodyStrong'>
							{formatMessage(t.pay, { amount: money(checkout.totalMinor) })}
						</AppText>
						{orders.length > 1 ? (
							<AppText variant='callout' color='textSecondary'>
								{t.payPerPackage}
							</AppText>
						) : null}
					</Fact>
				</View>

				{orders.length > 1
					? orders.map((order) => (
							<View key={order.id} style={styles.package}>
								<AppText variant='bodyStrong' accessibilityRole='header'>
									{formatMessage(t.packageTitle, { store: order.store.name, number: order.number })}
								</AppText>
								<AppText variant='callout'>
									{arrivalText(order.earliestDate, order.latestDate)}
								</AppText>
								{order.items.map((item) => (
									<AmountRow
										key={item.id}
										label={formatMessage(t.itemLine, {
											title: item.title,
											quantity: item.quantity,
										})}
										value={money(item.lineTotalMinor)}
									/>
								))}
								<AmountRow label={t.packageCash} value={money(order.codAmountMinor)} strong />
							</View>
						))
					: null}
			</Column>
		</Screen>
	)
}

function Fact({ icon, children }: { icon: SymbolViewProps['name']; children: ReactNode }) {
	const { colors } = useTheme()
	return (
		<View style={factStyles.row}>
			<SymbolView name={icon} size={layout.iconSize.md} tintColor={colors.textSecondary} />
			<View style={factStyles.text}>{children}</View>
		</View>
	)
}

const factStyles = StyleSheet.create({
	row: { flexDirection: 'row', gap: spacing.md },
	text: { flex: 1, gap: spacing.xxs },
})

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		content: { paddingTop: spacing.xl },
		hero: { alignItems: 'center', gap: spacing.sm },
		card: {
			gap: spacing.lg,
			padding: spacing.lg,
			borderRadius: radius.md,
			backgroundColor: colors.surface,
		},
		package: {
			gap: spacing.xs,
			paddingTop: spacing.md,
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: colors.border,
		},
	})
