import { Stack, router, useLocalSearchParams } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { PaginatedList } from '@/components/shared/PaginatedList'
import { Button, Chip, RowSkeletons } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy, formatInteger, formatMessage } from '@/i18n'
import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

import { groupLabel } from '../components/orderLabels'
import { OrderRow } from '../components/OrderRow'
import { useOrderCounts, useOrdersPage } from '../hooks/useOrders'
import { ORDER_STATUS_GROUPS, parseStatusGroupParam } from '../schemas/orderSchemas'
import type { OrderCounts, OrderStatusGroup } from '../types'

const t = copy.orders
const SKELETON_ROWS = 4

// In the URL, so a link (the Account tab's shortcuts) can open one group.
const selectGroup = (group: OrderStatusGroup | null) =>
	router.setParams({ status: group ?? undefined })

/** Account-only (guarded in the shop layout); `list_orders` returns the caller's orders only. */
export function OrdersScreen() {
	const styles = useThemedStyles(createStyles)
	const { status } = useLocalSearchParams<{ status?: string }>()
	const group = parseStatusGroupParam(status)
	const orders = useOrdersPage(group)
	const counts = useOrderCounts()
	const empty = t.empty[group ?? 'all']

	return (
		<SafeAreaView style={styles.root} edges={['left', 'right']}>
			<Stack.Screen options={{ title: t.title }} />
			<PaginatedList
				query={orders}
				errorTitle={t.loadFailedTitle}
				header={<GroupFilter selected={group} counts={counts.data} onSelect={selectGroup} />}
				skeleton={<RowSkeletons count={SKELETON_ROWS} />}
				empty={{
					icon: { ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' },
					title: empty.title,
					description: empty.description,
					action:
						group === null ? (
							<Button label={t.startShopping} onPress={() => router.navigate(routes.shopHome)} />
						) : undefined,
				}}
				renderItem={(order) => (
					<View style={styles.cell}>
						<OrderRow order={order} />
					</View>
				)}
				contentContainerStyle={styles.list}
			/>
		</SafeAreaView>
	)
}

interface GroupFilterProps {
	selected: OrderStatusGroup | null
	counts: OrderCounts | undefined
	onSelect: (group: OrderStatusGroup | null) => void
}

function GroupFilter({ selected, counts, onSelect }: GroupFilterProps) {
	const styles = useThemedStyles(createStyles)
	const label = (group: OrderStatusGroup) =>
		counts
			? formatMessage(t.groupWithCount, {
					label: groupLabel(group),
					count: formatInteger(counts[group]),
				})
			: groupLabel(group)

	return (
		<View style={styles.filters} accessibilityRole='radiogroup' accessibilityLabel={t.filtersLabel}>
			<Chip
				label={t.all}
				selection='single'
				selected={selected === null}
				onPress={() => onSelect(null)}
			/>
			{ORDER_STATUS_GROUPS.map((group) => (
				<Chip
					key={group}
					label={label(group)}
					selection='single'
					selected={selected === group}
					onPress={() => onSelect(group)}
				/>
			))}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		// On the root, so loading, error and empty states line up with the rows.
		root: {
			flex: 1,
			paddingHorizontal: layout.screenPaddingHorizontal,
			backgroundColor: colors.background,
		},
		list: { paddingBottom: spacing.xl },
		filters: {
			flexDirection: 'row',
			flexWrap: 'wrap',
			gap: spacing.sm,
			paddingVertical: spacing.lg,
		},
		cell: { paddingBottom: spacing.md },
	})
