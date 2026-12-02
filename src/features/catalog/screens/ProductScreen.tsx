import { createURL } from 'expo-linking'
import { Stack, router, useLocalSearchParams } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { useEffect, useState } from 'react'
import { RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { QueryStateView } from '@/components/shared/QueryStateView'
import {
	AppText,
	Button,
	EmptyState,
	IconButton,
	InlineMessage,
	Price,
	Screen,
} from '@/components/ui'
import { appConfig } from '@/config/app'
import { hrefs, routes, sharePaths } from '@/config/routes'
import { useAddToCart } from '@/features/cart/hooks/useAddToCart'
import { WishlistButton } from '@/features/wishlist/components/WishlistButton'
import { copy, formatInteger, formatMessage } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { logger } from '@/lib/logger'
import { useRefresh } from '@/lib/query/useRefresh'
import { layout, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { CategoryTrail } from '../components/CategoryTrail'
import { CityPickerSheet } from '../components/CityPickerSheet'
import { DeliveryCard } from '../components/DeliveryCard'
import { ProductDetailSkeleton } from '../components/ProductDetailSkeleton'
import { ProductGallery } from '../components/ProductGallery'
import {
	keySpecs,
	ratingAccessibilityText,
	ratingCountText,
	ratingText,
} from '../components/productLabels'
import { ProductRail } from '../components/ProductRail'
import { SellerCard } from '../components/SellerCard'
import { SpecsSheet } from '../components/SpecsSheet'
import { SpecTable } from '../components/SpecTable'
import { TrustCard } from '../components/TrustCard'
import { VariantPicker } from '../components/VariantPicker'
import { setBuyerCityId, useBuyerCityId } from '../hooks/buyerCity'
import { recordProductView, useRecentlyViewed } from '../hooks/recentlyViewed'
import { useProduct } from '../hooks/useCatalog'
import { useCities, useDeliveryEstimate } from '../hooks/useDelivery'
import { slugSchema } from '../schemas/catalogSchemas'
import { galleryImages, parseVariantParam, resolveVariant } from '../schemas/variantSelection'
import type { CategoryRef, ProductCard, ProductDetail } from '../types'

const t = copy.catalog.product

export function ProductScreen() {
	const params = useLocalSearchParams()
	const slugResult = slugSchema.safeParse(Array.isArray(params.slug) ? params.slug[0] : params.slug)
	const slug = slugResult.success ? slugResult.data : null
	const product = useProduct(slug)
	const recentlyViewed = useRecentlyViewed()

	if (slug === null) return <ProductUnavailable category={null} />

	return (
		<QueryStateView
			query={product}
			errorTitle={t.loadFailedTitle}
			skeleton={<ProductDetailSkeleton />}
			// The page shows a failed refresh inside its scroll view.
			showRefreshError={false}
			frame={(placeholder, { isError }) => (
				<Screen edges={['bottom', 'left', 'right']} centerContent={isError}>
					{placeholder}
				</Screen>
			)}
		>
			{(detail) =>
				// A listed product always has an active variant; without one there is nothing to sell.
				detail === null || detail.variants.length === 0 ? (
					// Withdrawn while open, or a link to something no longer sold: the category it was
					// last seen in is the closest useful place to send the buyer.
					<ProductUnavailable
						category={recentlyViewed.find((entry) => entry.slug === slug)?.category ?? null}
					/>
				) : (
					<ProductDetailView
						product={detail}
						variantParam={params.variant}
						refreshError={product.isRefetchError ? product.error : null}
						refetch={product.refetch}
					/>
				)
			}
		</QueryStateView>
	)
}

interface ProductDetailViewProps {
	product: ProductDetail
	variantParam: string | string[] | undefined
	refreshError: unknown
	refetch: () => Promise<unknown>
}

function ProductDetailView({
	product,
	variantParam,
	refreshError,
	refetch,
}: ProductDetailViewProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const insets = useSafeAreaInsets()
	const cityId = useBuyerCityId()
	const [cityPickerOpen, setCityPickerOpen] = useState(false)
	const cities = useCities({ enabled: cityId !== null || cityPickerOpen })
	const estimate = useDeliveryEstimate(cityId)
	const [specsOpen, setSpecsOpen] = useState(false)

	const variant = resolveVariant(product.variants, parseVariantParam(variantParam))
	const leafCategory = product.categoryPath.at(-1) ?? null
	const highlights = keySpecs(product.specGroups, appConfig.catalog.keySpecCount)
	const specCount = product.specGroups.reduce((total, group) => total + group.specs.length, 0)

	const leafSlug = leafCategory?.slug
	const leafName = leafCategory?.name
	useEffect(() => {
		recordProductView({
			productId: product.id,
			slug: product.slug,
			category: leafSlug && leafName ? { slug: leafSlug, name: leafName } : null,
		})
	}, [product.id, product.slug, leafSlug, leafName])

	const { refreshing, refresh } = useRefresh(() =>
		Promise.all([refetch(), cityId === null ? null : estimate.refetch()]),
	)

	const share = () => {
		const url = createURL(sharePaths.product(product.slug))
		Share.share({ message: formatMessage(t.shareMessage, { title: product.title, url }) }).catch(
			(error: unknown) => logger.error('Share sheet failed', error),
		)
	}

	const openProduct = (card: ProductCard) => router.push(hrefs.product(card.slug))

	return (
		<View style={styles.root}>
			<Stack.Screen
				options={{
					headerRight: () => (
						<View style={styles.headerActions}>
							<WishlistButton product={product} />
							<IconButton
								icon={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }}
								accessibilityLabel={t.share}
								onPress={share}
							/>
						</View>
					),
				}}
			/>
			<ScrollView
				contentContainerStyle={[styles.content, { paddingBottom: spacing.xxl }]}
				refreshControl={
					<RefreshControl
						refreshing={refreshing}
						onRefresh={() => void refresh()}
						tintColor={colors.primary}
					/>
				}
			>
				{refreshError ? (
					<View style={styles.section}>
						<InlineMessage message={getErrorMessage(refreshError)} />
					</View>
				) : null}

				{/* Remounted per variant so the gallery opens on the newly selected variant's photo. */}
				<ProductGallery
					key={variant?.id}
					productId={product.id}
					title={product.title}
					images={galleryImages(product.images, variant?.id ?? null)}
				/>

				<View style={styles.section}>
					<CategoryTrail path={product.categoryPath} />
					{product.brand ? (
						<AppText variant='label' color='primary'>
							{product.brand.name}
						</AppText>
					) : null}
					<AppText variant='headline' accessibilityRole='header'>
						{product.title}
					</AppText>
					<RatingSummary rating={product.rating} soldCount={product.soldCount} />
					{variant ? (
						<Price
							amount={variant.price.amountMinor}
							compareAt={variant.price.compareAtMinor}
							currency={variant.price.currency}
							size='large'
						/>
					) : null}
					<AppText variant='caption' color='textSecondary'>
						{t.taxNote}
					</AppText>
				</View>

				<View style={styles.section}>
					<VariantPicker
						optionNames={product.optionNames}
						variants={product.variants}
						selected={variant}
						onSelect={(next) => router.setParams({ variant: next.id })}
					/>
				</View>

				<View style={styles.cards}>
					<DeliveryCard
						cityId={cityId}
						cities={cities}
						estimate={estimate}
						onChooseCity={() => setCityPickerOpen(true)}
					/>
					<TrustCard
						warranty={product.warranty}
						ptaStatus={product.ptaStatus}
						condition={product.condition}
						conditionGrade={product.conditionGrade}
					/>
					<SellerCard store={product.store} />
				</View>

				{highlights.length > 0 ? (
					<View style={styles.section}>
						<AppText variant='headline' accessibilityRole='header'>
							{t.specs.title}
						</AppText>
						<SpecTable specs={highlights} />
						{specCount > highlights.length ? (
							<Button label={t.specs.all} variant='secondary' onPress={() => setSpecsOpen(true)} />
						) : null}
					</View>
				) : null}

				<ProductRail title={t.similar} products={product.similar} onPressProduct={openProduct} />
			</ScrollView>

			<View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
				<AddToCart
					variantId={variant?.id ?? null}
					available={variant?.availability !== 'out_of_stock'}
				/>
			</View>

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
			{specsOpen ? (
				<SpecsSheet groups={product.specGroups} onClose={() => setSpecsOpen(false)} />
			) : null}
		</View>
	)
}

/** Adds one of the selected variant. Guests' carts live on the device, so this works offline. */
function AddToCart({ variantId, available }: { variantId: string | null; available: boolean }) {
	const styles = useThemedStyles(createStyles)
	const { add, adding, addedVariantId, error } = useAddToCart()

	if (variantId === null) return null
	if (!available) return <Button label={copy.cart.outOfStock} disabled onPress={() => undefined} />

	return (
		<View style={styles.addToCart}>
			<InlineMessage message={error} />
			{addedVariantId === variantId ? (
				<View style={styles.added}>
					<InlineMessage message={copy.cart.added} tone='success' live={false} />
					<Button
						label={copy.cart.viewCart}
						variant='secondary'
						onPress={() => router.navigate(routes.shopCart)}
					/>
				</View>
			) : (
				<Button label={copy.cart.add} loading={adding} onPress={() => add(variantId)} />
			)}
		</View>
	)
}

function RatingSummary({ rating, soldCount }: Pick<ProductDetail, 'rating' | 'soldCount'>) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	if (rating.count === 0 && soldCount === 0) return null
	return (
		<View style={styles.rating}>
			{rating.count > 0 ? (
				<View style={styles.rating} accessible accessibilityLabel={ratingAccessibilityText(rating)}>
					<SymbolView
						name={{ ios: 'star.fill', android: 'star', web: 'star' }}
						size={layout.iconSize.sm}
						tintColor={colors.warning}
					/>
					<AppText variant='label'>{ratingText(rating.average)}</AppText>
					<AppText variant='caption' color='textSecondary'>
						{ratingCountText(rating.count)}
					</AppText>
				</View>
			) : null}
			{soldCount > 0 ? (
				<AppText variant='caption' color='textSecondary'>
					{formatMessage(t.soldCount, { count: formatInteger(soldCount) })}
				</AppText>
			) : null}
		</View>
	)
}

function ProductUnavailable({ category }: { category: Pick<CategoryRef, 'slug' | 'name'> | null }) {
	return (
		<Screen edges={['bottom', 'left', 'right']} centerContent>
			<EmptyState
				icon={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}
				title={t.unavailableTitle}
				description={t.unavailableDescription}
				action={
					category ? (
						<Button
							label={formatMessage(t.browseCategory, { category: category.name })}
							variant='secondary'
							onPress={() => router.replace(hrefs.category(category.slug))}
						/>
					) : (
						<Button
							label={t.browseCategories}
							variant='secondary'
							onPress={() => router.navigate(routes.shopCategories)}
						/>
					)
				}
			/>
		</Screen>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		headerActions: { flexDirection: 'row', alignItems: 'center' },
		footer: {
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingTop: spacing.md,
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: colors.border,
			backgroundColor: colors.background,
		},
		addToCart: { gap: spacing.sm },
		added: { gap: spacing.sm },
		content: { gap: spacing.xl, paddingTop: spacing.md },
		section: { gap: spacing.sm, paddingHorizontal: layout.screenPaddingHorizontal },
		cards: { gap: spacing.md, paddingHorizontal: layout.screenPaddingHorizontal },
		rating: {
			flexDirection: 'row',
			flexWrap: 'wrap',
			alignItems: 'center',
			columnGap: spacing.sm,
			rowGap: spacing.xxs,
		},
	})
