import { Stack, router, useLocalSearchParams } from 'expo-router'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { AppText, Button, Chip, IconButton, Price, RemoteImage, SearchField } from '@/components/ui'
import { appConfig } from '@/config/app'
import { hrefs, routes } from '@/config/routes'
import { copy, formatMessage } from '@/i18n'
import { useDebouncedValue } from '@/lib/time/useDebouncedValue'
import { flipInRtl, layout, motion, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { suggestionParts } from '../components/searchLabels'
import { clearRecentSearches, recordSearch, useRecentSearches } from '../hooks/recentSearches'
import { useSearchSuggestions } from '../hooks/useSearch'
import { normalizeSearchQuery } from '../schemas/catalogSchemas'
import type { ProductCard } from '../types'

const t = copy.catalog.search

export function SearchScreen() {
	const styles = useThemedStyles(createStyles)
	const params = useLocalSearchParams()
	const [text, setText] = useState(
		() => normalizeSearchQuery(Array.isArray(params.q) ? params.q[0] : params.q) ?? '',
	)
	const query = normalizeSearchQuery(text)
	const debounced = useDebouncedValue(query, appConfig.search.suggestDebounceMs)
	const suggestions = useSearchSuggestions(debounced)
	const recent = useRecentSearches()
	const typing = query !== null && query.length >= appConfig.search.minSuggestLength

	const submit = (value: string | null, categorySlug?: string) => {
		const normalized = normalizeSearchQuery(value)
		if (normalized === null) return
		recordSearch(normalized)
		// Replace, so back from the results returns to where the search started.
		router.replace(hrefs.searchResults({ query: normalized, categorySlug }))
	}

	const goBack = () => (router.canGoBack() ? router.back() : router.replace(routes.shopHome))

	return (
		<SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
			<Stack.Screen options={{ headerShown: false }} />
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
					value={text}
					onChangeText={setText}
					onClear={() => setText('')}
					onSubmitEditing={() => submit(text)}
					maxLength={appConfig.search.maxQueryLength}
					autoFocus
				/>
			</View>
			<ScrollView
				contentContainerStyle={styles.content}
				keyboardShouldPersistTaps='handled'
				keyboardDismissMode='on-drag'
			>
				{typing ? (
					<Suggestions
						typed={query}
						suggestions={suggestions.data}
						failed={suggestions.isError && !suggestions.data}
						onSearch={submit}
					/>
				) : (
					<>
						{recent.length > 0 ? (
							<View style={styles.section}>
								<View style={styles.sectionHeader}>
									<AppText variant='headline' accessibilityRole='header' style={styles.flex}>
										{t.recentTitle}
									</AppText>
									<Button
										label={t.clearRecent}
										variant='ghost'
										fullWidth={false}
										onPress={clearRecentSearches}
									/>
								</View>
								{recent.map((item) => (
									<Row
										key={item}
										icon={{ ios: 'clock.arrow.circlepath', android: 'history', web: 'history' }}
										accessibilityLabel={formatMessage(t.suggestionLabel, { query: item })}
										onPress={() => submit(item)}
									>
										<AppText variant='body' numberOfLines={1}>
											{item}
										</AppText>
									</Row>
								))}
							</View>
						) : null}
						<View style={styles.section}>
							<AppText variant='headline' accessibilityRole='header'>
								{t.popularTitle}
							</AppText>
							<View style={styles.chips}>
								{t.popular.map((item) => (
									<Chip key={item} label={item} onPress={() => submit(item)} />
								))}
							</View>
						</View>
					</>
				)}
			</ScrollView>
		</SafeAreaView>
	)
}

interface SuggestionsProps {
	typed: string
	suggestions: ReturnType<typeof useSearchSuggestions>['data']
	failed: boolean
	onSearch: (query: string, categorySlug?: string) => void
}

function Suggestions({ typed, suggestions, failed, onSearch }: SuggestionsProps) {
	const styles = useThemedStyles(createStyles)
	if (failed) {
		return (
			<AppText variant='callout' color='textSecondary' style={styles.notice}>
				{t.suggestionsFailed}
			</AppText>
		)
	}
	if (!suggestions) return null
	const { queries, category, products } = suggestions

	return (
		<View style={styles.section}>
			{queries.map((suggestion) => (
				<Row
					key={suggestion}
					icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
					accessibilityLabel={formatMessage(t.suggestionLabel, { query: suggestion })}
					onPress={() => onSearch(suggestion)}
				>
					<AppText variant='body' numberOfLines={2}>
						{suggestionParts(suggestion, typed).map((part, index) => (
							<AppText key={index} variant={part.typed ? 'body' : 'bodyStrong'}>
								{part.text}
							</AppText>
						))}
					</AppText>
				</Row>
			))}
			{category ? (
				<Row
					icon={{ ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' }}
					accessibilityLabel={formatMessage(t.inCategoryLabel, {
						query: typed,
						category: category.name,
					})}
					onPress={() => onSearch(typed, category.slug)}
				>
					<View style={styles.scoped}>
						<AppText variant='body' numberOfLines={1}>
							{typed}
						</AppText>
						<AppText variant='bodyStrong' color='primary' numberOfLines={1}>
							{formatMessage(t.inCategory, { category: category.name })}
						</AppText>
					</View>
				</Row>
			) : null}
			{products.length > 0 ? (
				<>
					<AppText variant='label' color='textSecondary' accessibilityRole='header'>
						{t.productsTitle}
					</AppText>
					{products.map((product) => (
						<ProductSuggestion key={product.id} product={product} />
					))}
				</>
			) : null}
		</View>
	)
}

function ProductSuggestion({ product }: { product: ProductCard }) {
	const styles = useThemedStyles(createStyles)
	return (
		<Pressable
			accessibilityRole='button'
			accessibilityLabel={product.title}
			onPress={() => router.push(hrefs.product(product.slug))}
			style={({ pressed }) => [styles.row, pressed && styles.pressed]}
		>
			<View style={styles.thumb}>
				<RemoteImage
					sources={product.image?.sources ?? null}
					placeholderColor={product.image?.placeholderColor}
					recyclingKey={product.id}
				/>
			</View>
			<View style={styles.flex}>
				<AppText variant='callout' numberOfLines={2}>
					{product.title}
				</AppText>
				<Price
					amount={product.price.amountMinor}
					compareAt={product.price.compareAtMinor}
					currency={product.price.currency}
				/>
			</View>
		</Pressable>
	)
}

interface RowProps {
	icon: SymbolViewProps['name']
	accessibilityLabel: string
	onPress: () => void
	children: ReactNode
}

function Row({ icon, accessibilityLabel, onPress, children }: RowProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	return (
		<Pressable
			accessibilityRole='button'
			accessibilityLabel={accessibilityLabel}
			onPress={onPress}
			style={({ pressed }) => [styles.row, pressed && styles.pressed]}
		>
			<SymbolView name={icon} size={layout.iconSize.sm} tintColor={colors.textSecondary} />
			<View style={styles.flex}>{children}</View>
		</Pressable>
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
		content: {
			gap: spacing.xl,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.lg,
		},
		section: { gap: spacing.sm },
		sectionHeader: { flexDirection: 'row', alignItems: 'center' },
		chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
		row: {
			minHeight: layout.minTouchTarget,
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.md,
			paddingVertical: spacing.xs,
		},
		scoped: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.xs },
		thumb: { width: layout.controlHeight },
		flex: { flex: 1 },
		notice: { paddingVertical: spacing.sm },
		pressed: { opacity: motion.pressedOpacity },
	})
