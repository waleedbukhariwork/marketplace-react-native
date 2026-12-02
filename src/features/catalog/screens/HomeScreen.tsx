import { router } from 'expo-router'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { useMemo } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { QueryStateView } from '@/components/shared/QueryStateView'
import { AppText, BrandMark, EmptyState, SearchField, Skeleton } from '@/components/ui'
import { hrefs, routes } from '@/config/routes'
import { copy } from '@/i18n'
import { useRefresh } from '@/lib/query/useRefresh'
import { layout, motion, radius, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { categoryIcon } from '../components/categoryIcons'
import { ProductRail } from '../components/ProductRail'
import { useRecentlyViewed } from '../hooks/recentlyViewed'
import { useCategories, useHomeFeed, useProductCards } from '../hooks/useCatalog'
import type { Category, ProductCard } from '../types'

const t = copy.catalog.home

const openProduct = (product: ProductCard) => router.push(hrefs.product(product.slug))

const TRUST: { label: string; icon: SymbolViewProps['name'] }[] = [
	{ label: t.trustCod, icon: { ios: 'banknote', android: 'payments', web: 'payments' } },
	{
		label: t.trustWarranty,
		icon: { ios: 'checkmark.shield', android: 'verified_user', web: 'verified_user' },
	},
	{ label: t.trustReturns, icon: { ios: 'arrow.uturn.backward', android: 'undo', web: 'undo' } },
]

export function HomeScreen() {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const home = useHomeFeed()
	const categories = useCategories()
	const recentlyViewed = useRecentlyViewed()
	const recentIds = useMemo(() => recentlyViewed.map((entry) => entry.productId), [recentlyViewed])
	const recentCards = useProductCards(recentIds)
	const { refreshing, refresh } = useRefresh(() =>
		Promise.all([
			home.refetch(),
			categories.refetch(),
			recentIds.length > 0 ? recentCards.refetch() : null,
		]),
	)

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
				<View style={styles.brand}>
					<BrandMark size={layout.iconSize.xl} decorative />
					<AppText variant='title' accessibilityRole='header'>
						{copy.app.name}
					</AppText>
				</View>

				<View style={styles.search}>
					<SearchField
						accessibilityLabel={copy.catalog.search.fieldLabel}
						placeholder={copy.catalog.search.placeholder}
						onPress={() => router.push(routes.shopSearch)}
					/>
				</View>

				<View style={styles.trust}>
					{TRUST.map((item) => (
						<View key={item.label} style={styles.trustItem}>
							<SymbolView name={item.icon} size={layout.iconSize.sm} tintColor={colors.success} />
							<AppText variant='captionStrong' numberOfLines={2} style={styles.trustLabel}>
								{item.label}
							</AppText>
						</View>
					))}
				</View>

				{categories.data && categories.data.length > 0 ? (
					<CategoryRail categories={categories.data} />
				) : null}

				{/* Secondary: hidden while loading or failed rather than competing with the feed. */}
				{recentIds.length > 0 && recentCards.data ? (
					<ProductRail
						title={t.recentlyViewed}
						products={recentCards.data}
						onPressProduct={openProduct}
					/>
				) : null}

				<QueryStateView query={home} errorTitle={t.loadFailedTitle} skeleton={<HomeSkeleton />}>
					{(feed) =>
						feed.deals.length === 0 &&
						feed.popular.length === 0 &&
						feed.newArrivals.length === 0 ? (
							<EmptyState
								icon={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}
								title={t.emptyTitle}
								description={t.emptyDescription}
							/>
						) : (
							<>
								<ProductRail title={t.deals} products={feed.deals} onPressProduct={openProduct} />
								<ProductRail
									title={t.popular}
									products={feed.popular}
									onPressProduct={openProduct}
								/>
								<ProductRail
									title={t.newArrivals}
									products={feed.newArrivals}
									onPressProduct={openProduct}
								/>
							</>
						)
					}
				</QueryStateView>
			</ScrollView>
		</SafeAreaView>
	)
}

function CategoryRail({ categories }: { categories: readonly Category[] }) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	return (
		<View style={styles.section}>
			<AppText variant='headline' accessibilityRole='header' style={styles.sectionTitle}>
				{t.shopByCategory}
			</AppText>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.categoryRow}
			>
				{categories.map((category) => (
					<Pressable
						key={category.id}
						accessibilityRole='button'
						accessibilityLabel={category.name}
						onPress={() => router.push(hrefs.category(category.slug))}
						style={({ pressed }) => [styles.category, pressed && styles.pressed]}
					>
						<View style={styles.categoryIcon}>
							<SymbolView
								name={categoryIcon(category.iconKey)}
								size={layout.iconSize.lg}
								tintColor={colors.primary}
							/>
						</View>
						<AppText variant='captionStrong' align='center' numberOfLines={2}>
							{category.name}
						</AppText>
					</Pressable>
				))}
			</ScrollView>
		</View>
	)
}

function HomeSkeleton() {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.section}>
			<View style={styles.sectionTitle}>
				<Skeleton height={spacing.xl} width='40%' />
			</View>
			<View style={styles.skeletonRow}>
				{[0, 1, 2].map((index) => (
					<View key={index} style={styles.skeletonTile}>
						<Skeleton height={layout.railTileWidth} radius='md' />
						<Skeleton height={spacing.lg} />
						<Skeleton height={spacing.lg} width='60%' />
					</View>
				))}
			</View>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		content: { gap: spacing.xl, paddingVertical: spacing.lg },
		brand: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.sm,
			paddingHorizontal: layout.screenPaddingHorizontal,
		},
		search: { flexDirection: 'row', paddingHorizontal: layout.screenPaddingHorizontal },
		trust: {
			flexDirection: 'row',
			gap: spacing.sm,
			marginHorizontal: layout.screenPaddingHorizontal,
			padding: spacing.md,
			borderRadius: radius.md,
			backgroundColor: colors.surface,
		},
		trustItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
		trustLabel: { flexShrink: 1 },
		section: { gap: spacing.md },
		sectionTitle: { paddingHorizontal: layout.screenPaddingHorizontal },
		categoryRow: { gap: spacing.md, paddingHorizontal: layout.screenPaddingHorizontal },
		category: {
			width: layout.controlHeight + spacing.xl,
			minHeight: layout.minTouchTarget,
			alignItems: 'center',
			gap: spacing.xs,
		},
		categoryIcon: {
			width: layout.controlHeight + spacing.md,
			height: layout.controlHeight + spacing.md,
			borderRadius: radius.pill,
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: colors.primarySubtle,
		},
		pressed: { opacity: motion.pressedOpacity },
		skeletonRow: {
			flexDirection: 'row',
			gap: spacing.md,
			paddingHorizontal: layout.screenPaddingHorizontal,
		},
		skeletonTile: { width: layout.railTileWidth, gap: spacing.sm },
	})
