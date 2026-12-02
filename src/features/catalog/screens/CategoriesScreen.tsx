import { router } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { QueryStateView } from '@/components/shared/QueryStateView'
import { AppText, EmptyState, Skeleton } from '@/components/ui'
import { hrefs } from '@/config/routes'
import { copy, formatMessage } from '@/i18n'
import {
	flipInRtl,
	layout,
	motion,
	radius,
	spacing,
	useTheme,
	useThemedStyles,
	type Theme,
} from '@/theme'

import { categoryIcon } from '../components/categoryIcons'
import { useCategories } from '../hooks/useCatalog'
import type { Category } from '../types'

const t = copy.catalog.categories

export function CategoriesScreen() {
	const styles = useThemedStyles(createStyles)
	const categories = useCategories()
	const [selectedId, setSelectedId] = useState<string | null>(null)

	return (
		<SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
			<AppText variant='title' accessibilityRole='header' style={styles.title}>
				{t.title}
			</AppText>
			<QueryStateView
				query={categories}
				errorTitle={t.loadFailedTitle}
				skeleton={<CategoriesSkeleton />}
			>
				{(roots) => {
					// Falls back to the first root, and recovers if the selected one disappears after a refresh.
					const selected = roots.find((root) => root.id === selectedId) ?? roots[0] ?? null
					if (!selected) {
						return (
							<EmptyState
								icon={{ ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' }}
								title={t.emptyTitle}
								description={t.emptyDescription}
							/>
						)
					}
					return (
						<View style={styles.panes}>
							<ScrollView style={styles.rail} accessibilityRole='tablist'>
								{roots.map((root) => {
									const isSelected = root.id === selected.id
									return (
										<Pressable
											key={root.id}
											accessibilityRole='tab'
											accessibilityState={{ selected: isSelected }}
											accessibilityLabel={root.name}
											onPress={() => setSelectedId(root.id)}
											style={[styles.railItem, isSelected && styles.railItemSelected]}
										>
											<AppText variant='label' color={isSelected ? 'primary' : 'textPrimary'}>
												{root.name}
											</AppText>
										</Pressable>
									)
								})}
							</ScrollView>
							<CategoryChildren category={selected} />
						</View>
					)
				}}
			</QueryStateView>
		</SafeAreaView>
	)
}

function CategoryChildren({ category }: { category: Category }) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	return (
		<ScrollView style={styles.detail} contentContainerStyle={styles.detailContent}>
			<Pressable
				accessibilityRole='button'
				onPress={() => router.push(hrefs.category(category.slug))}
				style={({ pressed }) => [styles.shopAll, pressed && styles.pressed]}
			>
				<AppText variant='bodyStrong' color='primary' style={styles.shopAllLabel}>
					{formatMessage(t.shopAll, { name: category.name })}
				</AppText>
				<SymbolView
					name={{ ios: 'chevron.forward', android: 'chevron_right', web: 'chevron_right' }}
					size={layout.iconSize.sm}
					tintColor={colors.primary}
					style={flipInRtl}
				/>
			</Pressable>
			<View style={styles.grid}>
				{category.children.map((child) => (
					<Pressable
						key={child.id}
						accessibilityRole='button'
						accessibilityLabel={child.name}
						onPress={() => router.push(hrefs.category(child.slug))}
						style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
					>
						<View style={styles.tileIcon}>
							<SymbolView
								name={categoryIcon(child.iconKey)}
								size={layout.iconSize.lg}
								tintColor={colors.primary}
							/>
						</View>
						<AppText variant='captionStrong' align='center' numberOfLines={2}>
							{child.name}
						</AppText>
					</Pressable>
				))}
			</View>
		</ScrollView>
	)
}

function CategoriesSkeleton() {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.panes}>
			<View style={[styles.rail, styles.skeletonRail]}>
				{[0, 1, 2, 3, 4].map((index) => (
					<Skeleton key={index} height={spacing.xl} />
				))}
			</View>
			<View style={[styles.detail, styles.skeletonGrid]}>
				{[0, 1, 2, 3].map((index) => (
					<Skeleton key={index} height={layout.controlHeight * 2} width='47%' radius='md' />
				))}
			</View>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		title: { paddingHorizontal: layout.screenPaddingHorizontal, paddingVertical: spacing.md },
		panes: { flex: 1, flexDirection: 'row' },
		rail: { flexGrow: 0, flexBasis: '32%', backgroundColor: colors.surface },
		railItem: {
			minHeight: layout.controlHeight + spacing.md,
			justifyContent: 'center',
			paddingHorizontal: spacing.md,
			borderStartWidth: spacing.xs,
			borderStartColor: 'transparent',
		},
		railItemSelected: { backgroundColor: colors.background, borderStartColor: colors.primary },
		detail: { flex: 1 },
		detailContent: { padding: spacing.lg, gap: spacing.lg },
		shopAll: {
			minHeight: layout.minTouchTarget,
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.sm,
		},
		shopAllLabel: { flex: 1 },
		grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
		tile: { width: '47%', alignItems: 'center', gap: spacing.sm },
		tileIcon: {
			width: '100%',
			aspectRatio: 1.4,
			borderRadius: radius.md,
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: colors.primarySubtle,
		},
		pressed: { opacity: motion.pressedOpacity },
		skeletonRail: { gap: spacing.lg, padding: spacing.md },
		skeletonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, padding: spacing.lg },
	})
