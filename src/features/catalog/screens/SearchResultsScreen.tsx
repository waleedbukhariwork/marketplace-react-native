import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import {
	AppText,
	Button,
	Chip,
	EmptyState,
	IconButton,
	SearchField,
	type EmptyStateProps,
} from '@/components/ui'
import { hrefs, routes } from '@/config/routes'
import { WishlistButton } from '@/features/wishlist/components/WishlistButton'
import { copy, formatMessage } from '@/i18n'
import { flipInRtl, layout, motion, spacing, useThemedStyles, type Theme } from '@/theme'

import type { AppliedFilter } from '../components/filterLabels'
import { ProductListing } from '../components/ProductListing'
import { recordSearch } from '../hooks/recentSearches'
import { useCategory } from '../hooks/useCatalog'
import { useSearchCorrection } from '../hooks/useSearch'
import {
	emptyFilters,
	filtersFromParams,
	filtersToParams,
	slugSchema,
} from '../schemas/catalogSchemas'
import type { ProductListFilters } from '../types'

const t = copy.catalog.search

export function SearchResultsScreen() {
	const styles = useThemedStyles(createStyles)
	const params = useLocalSearchParams()
	const categoryResult = slugSchema.safeParse(
		Array.isArray(params.category) ? params.category[0] : params.category,
	)
	const linkedSlug = categoryResult.success ? categoryResult.data : null
	const category = useCategory(linkedSlug)
	// A link to a category that no longer exists searches everywhere instead of nothing.
	const categorySlug = category.data === null ? null : linkedSlug
	// Query, scope and filters all live in the route: back, share and deep links keep them.
	const filters = filtersFromParams(categorySlug, params)
	const query = filters.query
	const correction = useSearchCorrection(query, { enabled: !filters.exactQuery })

	const update = (next: ProductListFilters) =>
		router.setParams({
			...filtersToParams(next, filters),
			category: next.categorySlug ?? undefined,
		})
	const searchFor = (text: string) => {
		recordSearch(text)
		update(emptyFilters(null, text))
	}
	const goBack = () => (router.canGoBack() ? router.back() : router.replace(routes.shopHome))

	const bar = (
		<View style={styles.bar}>
			<IconButton
				icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
				accessibilityLabel={t.back}
				onPress={goBack}
				style={flipInRtl}
			/>
			<SearchField
				accessibilityLabel={t.fieldLabel}
				placeholder={t.placeholder}
				value={query ?? ''}
				onPress={() => router.push(hrefs.search(query ?? undefined))}
			/>
		</View>
	)

	if (query === null) {
		return (
			<SafeAreaView style={styles.root} edges={['top', 'left', 'right', 'bottom']}>
				<Stack.Screen options={{ headerShown: false }} />
				{bar}
				<EmptyState
					icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
					title={t.noQueryTitle}
					action={<Button label={t.startSearch} onPress={() => router.push(hrefs.search())} />}
				/>
			</SafeAreaView>
		)
	}

	const scopeChips: AppliedFilter[] =
		categorySlug === null
			? []
			: [
					{
						key: 'scope:category',
						label: formatMessage(t.categoryChip, {
							category: category.data?.name ?? categorySlug,
						}),
						without: () => ({ ...filters, categorySlug: null }),
					},
				]

	const corrected = !filters.exactQuery ? (correction.data ?? null) : null

	const noResults: EmptyStateProps = {
		icon: { ios: 'magnifyingglass', android: 'search_off', web: 'search_off' },
		title: formatMessage(t.noResultsTitle, { query: corrected ?? query }),
		description: t.noResultsDescription,
		action: (
			<View style={styles.alternatives}>
				<AppText variant='label' accessibilityRole='header'>
					{t.tryInstead}
				</AppText>
				<View style={styles.chips}>
					{t.popular.map((item) => (
						<Chip key={item} label={item} onPress={() => searchFor(item)} />
					))}
				</View>
				<Button
					label={t.browseCategories}
					variant='secondary'
					onPress={() => router.navigate(routes.shopCategories)}
				/>
			</View>
		),
	}

	return (
		<SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
			<Stack.Screen options={{ headerShown: false }} />
			{bar}
			<ProductListing
				filters={filters}
				onChange={update}
				onClearAll={() => update(emptyFilters(null, query, filters.exactQuery))}
				scopeChips={scopeChips}
				errorTitle={t.loadFailedTitle}
				renderTileAccessory={(product) => <WishlistButton product={product} appearance='overlay' />}
				empty={noResults}
				intro={
					corrected ? (
						<View style={styles.correction} accessibilityLiveRegion='polite'>
							<AppText variant='callout'>
								{formatMessage(t.showingResultsFor, { query: corrected })}
							</AppText>
							<Pressable
								accessibilityRole='button'
								onPress={() => update({ ...filters, exactQuery: true })}
								style={({ pressed }) => [styles.link, pressed && styles.pressed]}
							>
								<AppText variant='callout' color='primary'>
									{formatMessage(t.searchInsteadFor, { query })}
								</AppText>
							</Pressable>
						</View>
					) : undefined
				}
			/>
		</SafeAreaView>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		bar: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.xs,
			paddingStart: spacing.xs,
			paddingEnd: layout.screenPaddingHorizontal,
			paddingVertical: spacing.sm,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		correction: {
			gap: spacing.xs,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingTop: spacing.md,
		},
		link: { minHeight: layout.minTouchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
		alternatives: { gap: spacing.md },
		chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
		pressed: { opacity: motion.pressedOpacity },
	})
