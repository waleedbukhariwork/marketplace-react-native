import { router } from 'expo-router'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText, Column, SettingsSection, Skeleton } from '@/components/ui'
import { hrefs, routes } from '@/config/routes'
import { groupLabel } from '@/features/orders/components/orderLabels'
import { OrderRow } from '@/features/orders/components/OrderRow'
import { useLatestActiveOrder, useOrderCounts } from '@/features/orders/hooks/useOrders'
import { ORDER_STATUS_GROUPS } from '@/features/orders/schemas/orderSchemas'
import type { OrderCounts, OrderStatusGroup } from '@/features/orders/types'
import { copy, formatInteger, formatMessage } from '@/i18n'
import { layout, motion, spacing, useTheme } from '@/theme'

const t = copy.account

const GROUP_ICONS: Record<OrderStatusGroup, SymbolViewProps['name']> = {
	processing: { ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' },
	on_the_way: { ios: 'box.truck', android: 'local_shipping', web: 'local_shipping' },
	delivered: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
	cancelled: {
		ios: 'arrow.uturn.backward.circle',
		android: 'assignment_return',
		web: 'assignment_return',
	},
}

/** "My orders": a shortcut with its count per status group, then the newest order in progress. */
export function OrdersSummary() {
	const counts = useOrderCounts()
	const latest = useLatestActiveOrder()
	return (
		<Column gap='md'>
			<SettingsSection
				title={t.orders}
				action={{
					label: t.seeAllOrders,
					accessibilityLabel: t.seeAllOrdersLabel,
					onPress: () => router.push(routes.shopOrders),
				}}
			>
				<GroupShortcuts counts={counts.data} loading={counts.isLoading} />
			</SettingsSection>
			{latest ? <OrderRow order={latest} /> : null}
		</Column>
	)
}

/** Without counts (failed, or offline before the first load) the shortcuts still open each group. */
function GroupShortcuts({
	counts,
	loading,
}: {
	counts: OrderCounts | undefined
	loading: boolean
}) {
	const { colors } = useTheme()
	return (
		<View style={styles.shortcuts}>
			{ORDER_STATUS_GROUPS.map((group) => {
				const label = groupLabel(group)
				const count = counts?.[group]
				return (
					<Pressable
						key={group}
						accessibilityRole='button'
						accessibilityLabel={count === undefined ? label : shortcutLabel(label, count)}
						accessibilityHint={t.shortcutHint}
						onPress={() => router.push(hrefs.orders(group))}
						style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
					>
						<SymbolView
							name={GROUP_ICONS[group]}
							size={layout.iconSize.md}
							tintColor={colors.primary}
						/>
						{count !== undefined ? (
							<AppText variant='headline'>{formatInteger(count)}</AppText>
						) : loading ? (
							<Skeleton height={spacing.xl} width={spacing.xl} />
						) : null}
						<AppText variant='caption' color='textSecondary' align='center'>
							{label}
						</AppText>
					</Pressable>
				)
			})}
		</View>
	)
}

const shortcutLabel = (label: string, count: number) =>
	count === 1
		? formatMessage(t.shortcutLabelOne, { label })
		: formatMessage(t.shortcutLabel, { label, count: formatInteger(count) })

const styles = StyleSheet.create({
	shortcuts: { flexDirection: 'row', padding: spacing.xs },
	shortcut: {
		flex: 1,
		minHeight: layout.minTouchTarget,
		alignItems: 'center',
		gap: spacing.xs,
		paddingHorizontal: spacing.xxs,
		paddingVertical: spacing.md,
	},
	pressed: { opacity: motion.pressedOpacity },
})
