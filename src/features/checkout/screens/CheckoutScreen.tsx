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
import { useAddresses, useOnAddressCreated } from '@/features/addresses/hooks/useAddresses'
import { useGuestCartMergeState } from '@/features/cart/hooks/guestCartMerge'
import { useCartActions } from '@/features/cart/hooks/useCart'
import { copy, formatMessage, formatMoney } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useSingleFlight } from '@/lib/query/useSingleFlight'
import { layout, radius, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import {
	blockerText,
	placeFailure,
	priceChanges,
	type PlaceFailure,
} from '../components/checkoutLabels'
import { CheckoutSection } from '../components/CheckoutSection'
import { DeliveryPackages } from '../components/DeliveryPackages'
import { ReviewItems } from '../components/ReviewItems'
import {
	useCheckoutQuote,
	useOrderKey,
	usePlaceOrder,
	useUnconfirmedOrder,
} from '../hooks/useCheckout'
import type { CheckoutQuote } from '../types'

const t = copy.checkout
const SKELETON_BLOCKS = 4

/**
 * One-page checkout (account-only, guarded in the shop layout). Every amount comes from the
 * server's quote; placing sends the total the buyer saw, and the server refuses if it moved.
 */
export function CheckoutScreen() {
	const styles = useThemedStyles(createStyles)
	const addresses = useAddresses()
	const merge = useGuestCartMergeState()
	const [chosenAddressId, setChosenAddressId] = useState<string | null>(null)
	// An address added from here ("Add new") is the one the buyer means to deliver to.
	useOnAddressCreated(setChosenAddressId)
	const [pickerOpen, setPickerOpen] = useState(false)
	const [failure, setFailure] = useState<PlaceFailure | null>(null)
	const [updating, setUpdating] = useState(false)
	const runOnce = useSingleFlight()
	// One key for this visit (or the unconfirmed order's): every retry reuses it, so it is placed once.
	const idempotencyKey = useOrderKey()
	const unconfirmedOrder = useUnconfirmedOrder()
	const place = usePlaceOrder()
	const cartActions = useCartActions()

	const usable = (addresses.data ?? []).filter((address) => address.city !== null)
	const address =
		usable.find((candidate) => candidate.id === chosenAddressId) ??
		usable.find((candidate) => candidate.isDefault) ??
		usable[0] ??
		null
	// Wait for the guest cart to join the account: quoting earlier would leave its lines out.
	const quote = useCheckoutQuote(address?.id ?? null, { enabled: !merge.pending && !merge.failed })
	const current = quote.data ?? null
	const busy = place.isPending || updating || cartActions.isUpdating

	const placeOrder = (attempted: CheckoutQuote) => {
		const total = attempted.cart.totalMinor
		if (!attempted.canPlace || total === null) return
		setFailure(null)
		runOnce(async () => {
			try {
				const checkout = await place.mutateAsync({
					idempotencyKey,
					addressId: attempted.address.id,
					expectedTotalMinor: total,
				})
				router.replace(hrefs.orderPlaced(checkout.id))
			} catch (error) {
				const next = placeFailure(error, attempted)
				setFailure(next)
				// A refusal means the server saw a different cart or total. Otherwise the cart may
				// already be ordered: keep the page as it was, so retrying stays possible.
				if (next.kind !== 'unconfirmed' && next.kind !== 'alreadyPlaced') void quote.refetch()
			}
		})
	}

	// The unconfirmed request went through (EL012, or the cart has emptied since): resending it
	// returns the order it placed.
	const request =
		failure?.kind === 'alreadyPlaced' ||
		(failure?.kind === 'unconfirmed' && current?.blocker === 'empty_cart')
			? unconfirmedOrder()
			: null
	const openPlacedOrder =
		request === null
			? undefined
			: () =>
					runOnce(async () => {
						try {
							const checkout = await place.mutateAsync(request)
							router.replace(hrefs.orderPlaced(checkout.id))
						} catch (error) {
							if (current) setFailure(placeFailure(error, current))
						}
					})

	const changeQuantity = (variantId: string, quantity: number) =>
		runOnce(async () => {
			setUpdating(true)
			try {
				await cartActions.setQuantity(variantId, quantity)
				setFailure(null)
			} catch (error) {
				setFailure({ kind: 'refused', message: getErrorMessage(error) ?? copy.errors.generic })
			} finally {
				setUpdating(false)
			}
		})

	// The buyer's confirmation for lines that cannot be ordered as they are (owner decision, M7).
	const updateOrder = (attempted: CheckoutQuote) =>
		runOnce(async () => {
			setUpdating(true)
			try {
				for (const line of attempted.cart.lines) {
					if (line.status === 'ok') continue
					await cartActions.setQuantity(
						line.variantId,
						line.status === 'quantity_reduced' ? line.purchasableQuantity : 0,
					)
				}
				setFailure(null)
			} catch (error) {
				setFailure({ kind: 'refused', message: getErrorMessage(error) ?? copy.errors.generic })
			} finally {
				setUpdating(false)
			}
		})

	const total = current?.cart.totalMinor ?? null
	const footer =
		current && current.blocker !== 'empty_cart' ? (
			<Button
				label={
					current.canPlace && total !== null
						? formatMessage(t.place, { total: formatMoney(total, current.cart.currency) })
						: t.placeUnavailable
				}
				loading={place.isPending}
				disabled={!current.canPlace || quote.isFetching || updating || cartActions.isUpdating}
				onPress={() => placeOrder(current)}
			/>
		) : undefined

	// The address is no longer deliverable (city withdrawn) or no longer the buyer's.
	const addressUnavailable = (
		<CheckoutSection
			title={t.sections.deliverTo}
			action={{
				label: t.change,
				accessibilityLabel: t.changeLabel,
				onPress: () => setPickerOpen(true),
			}}
		>
			<InlineMessage message={t.addressUnavailable} />
		</CheckoutSection>
	)

	function renderQuote(current: CheckoutQuote) {
		const notice = (
			<FailureNotice
				failure={failure}
				priceChangeLines={
					failure?.kind === 'priceChanged' && !quote.isFetching
						? priceChanges(failure.previous, current)
						: []
				}
				onOpenOrder={openPlacedOrder}
				opening={place.isPending}
			/>
		)
		if (current.blocker === 'empty_cart') {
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
		const blocker = blockerText(current)
		return (
			<>
				{notice}
				<CheckoutSection
					title={t.sections.deliverTo}
					action={{
						label: t.change,
						accessibilityLabel: t.changeLabel,
						onPress: () => setPickerOpen(true),
					}}
				>
					<AddressSummary address={current.address} />
				</CheckoutSection>
				<CheckoutSection title={t.sections.delivery}>
					<DeliveryPackages quote={current} />
				</CheckoutSection>
				<CheckoutSection title={t.sections.payment}>
					<PaymentMethod />
					<InlineMessage message={blocker} />
				</CheckoutSection>
				<CheckoutSection title={t.sections.review}>
					<ReviewItems
						quote={current}
						flaggedVariantId={failure?.kind === 'line' ? failure.variantId : null}
						busy={busy}
						updating={updating}
						onChangeQuantity={changeQuantity}
						onUpdateOrder={() => updateOrder(current)}
					/>
				</CheckoutSection>
			</>
		)
	}

	const body = (() => {
		if (merge.failed) {
			return <ErrorState title={t.mergeFailedTitle} message={t.mergeFailed} onRetry={merge.retry} />
		}
		return (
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
									onPress={() => router.push(routes.shopNewAddress)}
								/>
							</CheckoutSection>
						)
					}
					// Wait for the guest cart to join the account (the quote is held back meanwhile).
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
	})()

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
						setChosenAddressId(selected.id)
						setFailure(null)
						setPickerOpen(false)
					}}
					onAddNew={() => {
						setPickerOpen(false)
						router.push(routes.shopNewAddress)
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
				<Skeleton key={index} height={layout.railTileWidth / 2} radius='md' />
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
