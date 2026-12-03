import { router } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText, Badge, RemoteImage } from '@/components/ui'
import { hrefs } from '@/config/routes'
import { copy, formatMessage, formatMoney } from '@/i18n'
import { layout, motion, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { itemCountText, orderDateText, orderRowLabel, statusLabel, statusTone } from './orderLabels'
import type { OrderSummary } from '../types'

const t = copy.orders

/** One order in the history; the whole row opens it and is read as one sentence. */
export function OrderRow({ order }: { order: OrderSummary }) {
	const styles = useThemedStyles(createStyles)
	return (
		<Pressable
			accessibilityRole='button'
			accessibilityLabel={orderRowLabel(order)}
			accessibilityHint={t.rowHint}
			onPress={() => router.push(hrefs.order(order.id))}
			style={({ pressed }) => [styles.row, pressed && styles.pressed]}
		>
			<View style={styles.thumb}>
				<RemoteImage sources={order.firstItem?.imageSources ?? null} recyclingKey={order.id} />
			</View>
			<View style={styles.body}>
				<View style={styles.heading}>
					<AppText variant='bodyStrong' style={styles.store} numberOfLines={1}>
						{order.storeName}
					</AppText>
					<Badge label={statusLabel(order.status)} tone={statusTone(order.statusGroup)} />
				</View>
				{order.firstItem ? (
					<AppText variant='callout' numberOfLines={2}>
						{order.firstItem.title}
					</AppText>
				) : null}
				<AppText variant='caption' color='textSecondary'>
					{[
						formatMessage(t.orderNumber, { number: order.number }),
						itemCountText(order.itemCount),
						formatMoney(order.totalMinor, order.currency),
					].join(t.separator)}
				</AppText>
				<AppText variant='caption' color='textSecondary'>
					{orderDateText(order)}
				</AppText>
			</View>
		</Pressable>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		row: {
			flexDirection: 'row',
			gap: spacing.md,
			padding: spacing.md,
			borderRadius: radius.md,
			borderWidth: StyleSheet.hairlineWidth,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		pressed: { opacity: motion.pressedOpacity },
		thumb: { width: layout.rowThumbSize },
		body: { flex: 1, gap: spacing.xxs },
		heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
		store: { flexShrink: 1 },
	})
