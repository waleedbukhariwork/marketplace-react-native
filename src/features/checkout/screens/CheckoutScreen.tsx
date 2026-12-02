import { Stack, router } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import { LoadingPlaceholder } from '@/components/shared/QueryPlaceholders'
import { QueryStateView } from '@/components/shared/QueryStateView'
import {
	AppText,
	Button,
	EmptyState,
	ErrorState,
	InlineMessage,
	Screen,
	Skeleton,
} from '@/components/ui'
import { hrefs, routes } from '@/config/routes'
import { AddressPickerSheet } from '@/features/addresses/components/AddressPickerSheet'
import { AddressSummary } from '@/features/addresses/components/AddressSummary'
import { copy, formatMessage, formatMoney } from '@/i18n'
import { layout, radius, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { blockerText, priceChanges } from '../components/checkoutLabels'
import { CheckoutSection } from '../components/CheckoutSection'
import { DeliveryPackages } from '../components/DeliveryPackages'
import { ReviewItems } from '../components/ReviewItems'
import type { PlaceFailure } from '../hooks/placeFailure'
import { useCheckoutFlow } from '../hooks/useCheckoutFlow'
import type { CheckoutQuote } from '../types'

const t = copy.checkout
const SKELETON_BLOCKS = 4

/** One-page checkout (account-only, guarded in the shop layout); the flow lives in `useCheckoutFlow`. */
export function CheckoutScreen() {
	const styles = useThemedStyles(createStyles)
	const flow = useCheckoutFlow()
	const { addresses, address, merge, quote, failure } = flow
	const [pickerOpen, setPickerOpen] = useState(false)
	const current = quote.data ?? null

	const total = current?.cart.totalMinor ?? null
	const footer =
		current && current.blocker !== 'empty_cart' ? (
			<Button
				label={
					current.canPlace && total !== null
						? formatMessage(t.place, { total: formatMoney(total, current.cart.currency) })
						: t.placeUnavailable
				}
				loading={flow.placing}
				disabled={!flow.canPlace}
				onPress={flow.placeOrder}
			/>
		) : undefined

	const changeAddress = {
		label: t.change,
		accessibilityLabel: t.changeLabel,
		onPress: () => setPickerOpen(true),
	}

	// The address is no longer deliverable (city withdrawn) or no longer the buyer's.
	const addressUnavailable = (
		<CheckoutSection title={t.sections.deliverTo} action={changeAddress}>
			<InlineMessage message={t.addressUnavailable} />
		</CheckoutSection>
	)

	function renderQuote(loaded: CheckoutQuote) {
		const notice = (
			<FailureNotice
				failure={failure}
				priceChangeLines={
					failure?.kind === 'priceChanged' && !quote.isFetching
						? priceChanges(failure.previous, loaded)
						: []
				}
				onOpenOrder={flow.openPlacedOrder}
				opening={flow.placing}
			/>
		)
		if (loaded.blocker === 'empty_cart') {
			return (
				<>
					{notice}
					<EmptyState
						icon={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
						title={copy.cart.emptyTitle}
						description={copy.cart.emptyDescription}
						action={
							<Button
								label={copy.cart.startShopping}
								onPress={() => router.navigate(routes.shopHome)}
							/>
						}
					/>
				</>
			)
		}
		return (
			<>
				{notice}
				<CheckoutSection title={t.sections.deliverTo} action={changeAddress}>
					<AddressSummary address={loaded.address} />
				</CheckoutSection>
				<CheckoutSection title={t.sections.delivery}>
					<DeliveryPackages quote={loaded} />
				</CheckoutSection>
				<CheckoutSection title={t.sections.payment}>
					<PaymentMethod />
					<InlineMessage message={blockerText(loaded)} />
				</CheckoutSection>
				<CheckoutSection title={t.sections.review}>
					<ReviewItems
						quote={loaded}
						flaggedVariantId={failure?.kind === 'line' ? failure.variantId : null}
						busy={flow.busy}
						updating={flow.updating}
						onChangeQuantity={flow.changeQuantity}
						onUpdateOrder={flow.updateOrder}
					/>
				</CheckoutSection>
			</>
		)
	}

	const body = merge.failed ? (
		<ErrorState title={t.mergeFailedTitle} message={t.mergeFailed} onRetry={merge.retry} />
	) : (
		<QueryStateView
			query={addresses}
			errorTitle={t.loadFailedTitle}
			skeleton={<CheckoutSkeleton />}
		>
			{() => {
				if (address === null) {
					return (
						<CheckoutSection title={t.sections.deliverTo}>
							<AppText variant='callout' color='textSecondary'>
								{t.noAddressDescription}
							</AppText>
							<Button
								label={copy.addresses.add}
								onPress={() => router.push(hrefs.newAddress('checkout'))}
							/>
						</CheckoutSection>
					)
				}
				// The quote is held back while the guest cart joins the account.
				if (merge.pending) {
					return <LoadingPlaceholder skeleton={<CheckoutSkeleton />} label={t.preparingCart} />
				}
				return (
					<QueryStateView
						query={quote}
						errorTitle={t.loadFailedTitle}
						skeleton={<CheckoutSkeleton />}
					>
						{(loaded) => (loaded ? renderQuote(loaded) : addressUnavailable)}
					</QueryStateView>
				)
			}}
		</QueryStateView>
	)

	return (
		<Screen scroll edges={['bottom', 'left', 'right']} footer={footer}>
			<Stack.Screen options={{ title: t.title }} />
			<View style={styles.body}>{body}</View>
			{pickerOpen && addresses.data ? (
				<AddressPickerSheet
					addresses={addresses.data}
					selectedId={address?.id ?? null}
					onClose={() => setPickerOpen(false)}
					onSelect={(selected) => {
						flow.selectAddress(selected.id)
						setPickerOpen(false)
					}}
					onAddNew={() => {
						setPickerOpen(false)
						router.push(hrefs.newAddress('checkout'))
					}}
					onManage={() => {
						setPickerOpen(false)
						router.push(routes.shopAddresses)
					}}
				/>
			) : null}
		</Screen>
	)
}

function FailureNotice({
	failure,
	priceChangeLines,
	onOpenOrder,
	opening,
}: {
	failure: PlaceFailure | null
	priceChangeLines: string[]
	/** Opens the order an earlier attempt placed (after EL012), when it can be fetched. */
	onOpenOrder?: () => void
	opening: boolean
}) {
	const styles = useThemedStyles(createStyles)
	if (!failure) return null
	if (failure.kind === 'priceChanged') {
		return (
			<View style={styles.notice} accessibilityRole='alert' accessibilityLiveRegion='assertive'>
				<AppText variant='bodyStrong'>{t.priceChangedTitle}</AppText>
				{priceChangeLines.map((line) => (
					<AppText key={line} variant='callout'>
						{line}
					</AppText>
				))}
			</View>
		)
	}
	if (
		failure.kind === 'notPlaced' ||
		failure.kind === 'unconfirmed' ||
		failure.kind === 'alreadyPlaced'
	) {
		return (
			<View style={styles.notice}>
				<View accessible accessibilityRole='alert' accessibilityLiveRegion='assertive'>
					<AppText variant='bodyStrong'>{failure.title}</AppText>
					<AppText variant='callout'>{failure.message}</AppText>
				</View>
				{onOpenOrder ? (
					<Button
						label={t.seeOrder}
						variant='secondary'
						fullWidth={false}
						loading={opening}
						onPress={onOpenOrder}
					/>
				) : null}
			</View>
		)
	}
	return <InlineMessage message={failure.message} />
}

function PaymentMethod() {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	return (
		<View style={styles.payment}>
			<View style={styles.paymentText}>
				<AppText variant='bodyStrong'>{t.cod}</AppText>
				<AppText variant='caption' color='textSecondary'>
					{t.codDescription}
				</AppText>
			</View>
			<SymbolView
				name={{ ios: 'banknote', android: 'payments', web: 'payments' }}
				size={layout.iconSize.md}
				tintColor={colors.textSecondary}
			/>
		</View>
	)
}

function CheckoutSkeleton() {
	return (
		<View style={skeletonStyles.root}>
			{Array.from({ length: SKELETON_BLOCKS }, (_, index) => (
				<Skeleton key={index} height={layout.rowThumbSize} radius='md' />
			))}
		</View>
	)
}

const skeletonStyles = StyleSheet.create({ root: { gap: spacing.lg, paddingTop: spacing.lg } })

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		body: { paddingTop: spacing.sm },
		notice: {
			gap: spacing.xs,
			padding: spacing.lg,
			marginTop: spacing.md,
			borderRadius: radius.md,
			backgroundColor: colors.warningSubtle,
		},
		payment: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.md,
			padding: spacing.lg,
			borderRadius: radius.md,
			borderWidth: 1,
			borderColor: colors.primary,
		},
		paymentText: { flex: 1, gap: spacing.xxs },
	})
