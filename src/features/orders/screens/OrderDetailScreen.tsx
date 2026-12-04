import { Stack, router, useLocalSearchParams } from 'expo-router'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { z } from 'zod'

import { QueryStateView } from '@/components/shared/QueryStateView'
import {
	AmountRow,
	AppText,
	Badge,
	Button,
	Column,
	EmptyState,
	RemoteImage,
	Screen,
} from '@/components/ui'
import { routes } from '@/config/routes'
import { AddressSummary } from '@/features/addresses/components/AddressSummary'
import { copy, formatInteger, formatMessage, formatMoney, formatShortDate } from '@/i18n'
import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { arrivalText, placedText, statusLabel, statusTone } from '../components/orderLabels'
import { OrderSkeleton } from '../components/OrderSkeleton'
import { useOrder } from '../hooks/useOrders'
import type { OrderDetail, OrderItem } from '../types'

const t = copy.orders.detail

/** Account-only (guarded in the Account tab's stack); `get_order` is null for another buyer's order. */
export function OrderDetailScreen() {
	const params = useLocalSearchParams<{ id?: string }>()
	const orderId = z.uuid().safeParse(params.id).data ?? null
	const order = useOrder(orderId)

	return (
		<>
			<Stack.Screen options={{ title: t.title }} />
			{orderId === null ? (
				<OrderNotFound />
			) : (
				<QueryStateView query={order} errorTitle={t.loadFailedTitle} skeleton={<OrderSkeleton />}>
					{(loaded) => (loaded ? <Details order={loaded} /> : <OrderNotFound />)}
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
			action={<Button label={t.seeOrders} onPress={() => router.navigate(routes.shopOrders)} />}
		/>
	)
}

function Details({ order }: { order: OrderDetail }) {
	const styles = useThemedStyles(createStyles)
	const arrival = arrivalText(order)
	const money = (minor: number) => formatMoney(minor, order.currency)
	return (
		<Screen scroll edges={['bottom', 'left', 'right']}>
			<Column gap='xl' style={styles.content}>
				<Column gap='xs'>
					<View style={styles.heading}>
						<AppText variant='title' accessibilityRole='header' selectable style={styles.number}>
							{formatMessage(copy.orders.orderNumber, { number: order.number })}
						</AppText>
						<Badge label={statusLabel(order.status)} tone={statusTone(order.statusGroup)} />
					</View>
					<AppText variant='callout' color='textSecondary'>
						{[formatMessage(t.soldBy, { store: order.storeName }), placedText(order.placedOn)].join(
							copy.orders.separator,
						)}
					</AppText>
				</Column>

				<Section title={t.sections.status}>
					{order.timeline.map((event, index) => (
						<TimelineEntry
							key={`${event.status}-${index}`}
							label={formatMessage(t.timelineEntry, {
								status: statusLabel(event.status),
								date: formatShortDate(event.on),
							})}
							current={index === order.timeline.length - 1}
						/>
					))}
				</Section>

				<Section title={t.sections.items}>
					{order.items.map((item) => (
						<ItemRow key={item.id} item={item} money={money} />
					))}
				</Section>

				<Section title={t.sections.delivery}>
					{arrival ? <AppText variant='bodyStrong'>{arrival}</AppText> : null}
					<AddressSummary address={order.address} />
				</Section>

				<Section title={t.sections.payment}>
					<AmountRow label={t.subtotal} value={money(order.subtotalMinor)} />
					{/* 0 on every package but the first of a checkout, so never called "free". */}
					<AmountRow label={t.deliveryFee} value={money(order.deliveryFeeMinor)} />
					<AmountRow label={t.total} value={money(order.totalMinor)} strong />
					<AppText variant='callout'>{t.cod}</AppText>
					<AppText variant='caption' color='textSecondary'>
						{t.codDescription}
					</AppText>
				</Section>
			</Column>
		</Screen>
	)
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.section}>
			<AppText variant='headline' accessibilityRole='header'>
				{title}
			</AppText>
			{children}
		</View>
	)
}

function TimelineEntry({ label, current }: { label: string; current: boolean }) {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.event}>
			<View style={[styles.dot, current && styles.dotCurrent]} />
			<AppText variant={current ? 'bodyStrong' : 'callout'} style={styles.eventLabel}>
				{label}
			</AppText>
		</View>
	)
}

function ItemRow({ item, money }: { item: OrderItem; money: (minor: number) => string }) {
	const styles = useThemedStyles(createStyles)
	return (
		<View
			style={styles.item}
			accessible
			accessibilityLabel={formatMessage(t.itemLabel, {
				title: item.title,
				quantity: formatInteger(item.quantity),
				total: money(item.lineTotalMinor),
			})}
		>
			<View style={styles.thumb}>
				<RemoteImage sources={item.imageSources} />
			</View>
			<View style={styles.itemBody}>
				<AppText variant='callout' numberOfLines={2}>
					{item.title}
				</AppText>
				{item.optionValues.length > 0 ? (
					<AppText variant='caption' color='textSecondary'>
						{item.optionValues.join(copy.catalog.product.options.valueSeparator)}
					</AppText>
				) : null}
				<AppText variant='caption' color='textSecondary'>
					{formatMessage(t.itemDetails, {
						quantity: formatInteger(item.quantity),
						price: money(item.unitPriceMinor),
					})}
				</AppText>
			</View>
			<AppText variant='bodyStrong'>{money(item.lineTotalMinor)}</AppText>
		</View>
	)
}

const DOT_SIZE = spacing.sm

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		content: { paddingTop: spacing.lg },
		heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
		number: { flexShrink: 1 },
		section: {
			gap: spacing.sm,
			paddingTop: spacing.lg,
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: colors.border,
		},
		event: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
		dot: {
			width: DOT_SIZE,
			height: DOT_SIZE,
			borderRadius: radius.pill,
			backgroundColor: colors.borderStrong,
		},
		dotCurrent: { backgroundColor: colors.primary },
		eventLabel: { flex: 1 },
		item: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
		thumb: { width: layout.rowThumbSize },
		itemBody: { flex: 1, gap: spacing.xxs },
	})
