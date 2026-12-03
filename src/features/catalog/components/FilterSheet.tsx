import { useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'

import { SheetModal } from '@/components/shared/SheetModal'
import { AppText, Button, Chip, SwitchRow, TextField } from '@/components/ui'
import { copy, formatInteger, formatMessage } from '@/i18n'
import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

import {
	offeredFixedOptions,
	offeredOptions,
	offersPrice,
	offersSwitch,
} from './filterAvailability'
import { specValueLabel } from './filterLabels'
import {
	MAX_RUPEE_DIGITS,
	RATING_FILTERS,
	emptyFilters,
	minorToRupees,
	orderedPriceRange,
	productConditionSchema,
	rupeesToMinor,
	sortsFor,
	warrantyTypeSchema,
} from '../schemas/catalogSchemas'
import type { CatalogFacets, ProductListFilters } from '../types'

const f = copy.catalog.filters
const CONDITIONS = productConditionSchema.options
// "None" is not a choice a buyer filters for.
const WARRANTIES = warrantyTypeSchema.options.filter((type) => type !== 'none')

export interface FilterSheetProps {
	filters: ProductListFilters
	facets: CatalogFacets | undefined
	onApply: (next: ProductListFilters) => void
	onClose: () => void
}

const RATINGS: readonly number[] = RATING_FILTERS

/** "Label (count)" when the count is known. */
function optionLabel(label: string, count: number | null): string {
	return count === null
		? label
		: formatMessage(f.optionWithCount, { label, count: formatInteger(count) })
}

function toggle<T>(values: readonly T[], value: T): T[] {
	return values.includes(value) ? values.filter((v) => v !== value) : [...values, value].sort()
}

/**
 * Edits a draft; nothing reaches the list until "Show results". Mount it only while open, so
 * every opening starts from the applied filters.
 */
export function FilterSheet({ filters, facets, onApply, onClose }: FilterSheetProps) {
	const styles = useThemedStyles(createStyles)
	const [draft, setDraft] = useState(filters)
	const [minText, setMinText] = useState(
		filters.minPriceMinor === null ? '' : minorToRupees(filters.minPriceMinor),
	)
	const [maxText, setMaxText] = useState(
		filters.maxPriceMinor === null ? '' : minorToRupees(filters.maxPriceMinor),
	)
	const minInvalid = minText !== '' && rupeesToMinor(minText) === null
	const maxInvalid = maxText !== '' && rupeesToMinor(maxText) === null

	const apply = () => {
		if (minInvalid || maxInvalid) return
		onApply({ ...draft, ...orderedPriceRange(rupeesToMinor(minText), rupeesToMinor(maxText)) })
	}

	const reset = () => {
		setDraft(emptyFilters(filters.categorySlug, filters.query, filters.exactQuery))
		setMinText('')
		setMaxText('')
	}

	// Only filters that narrow this scope (same counts as the list), plus whatever is selected.
	const total = facets?.productCount ?? 0
	const counts = facets?.counts ?? undefined
	const brands = facets ? offeredOptions(facets.brands, total, draft.brands) : []
	const specs = (facets?.specs ?? [])
		.map((spec) => ({
			...spec,
			options: offeredOptions(spec.options, total, draft.specs[spec.key] ?? []),
		}))
		.filter((spec) => spec.options.length > 0)
	const conditions = offeredFixedOptions(CONDITIONS, counts?.conditions, total, draft.conditions)
	const warranties = offeredFixedOptions(WARRANTIES, counts?.warranties, total, draft.warrantyTypes)
	const ratings = offeredFixedOptions(
		RATINGS,
		counts?.ratings,
		total,
		draft.minRating === null ? [] : [draft.minRating],
	)
	const showInStock = !counts || offersSwitch(counts.inStock, total, draft.inStockOnly)
	const showPta = !counts || offersSwitch(counts.ptaApproved, total, draft.ptaApprovedOnly)
	const showPrice = offersPrice(facets, minText !== '' || maxText !== '')

	return (
		<SheetModal title={f.title} onClose={onClose}>
			<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps='handled'>
				<Section title={f.sortBy}>
					{sortsFor(draft.query).map((sort) => (
						<Chip
							key={sort}
							label={copy.catalog.sort[sort]}
							selection='single'
							selected={draft.sort === sort}
							onPress={() => setDraft({ ...draft, sort })}
						/>
					))}
				</Section>

				{showPrice ? (
					<View style={sectionStyles.section}>
						<AppText variant='label' accessibilityRole='header'>
							{f.price}
						</AppText>
						<View style={styles.priceRow}>
							<View style={styles.priceField}>
								<TextField
									label={f.priceMin}
									value={minText}
									onChangeText={setMinText}
									keyboardType='number-pad'
									inputMode='numeric'
									maxLength={MAX_RUPEE_DIGITS}
									placeholder={facets?.price ? minorToRupees(facets.price.minMinor) : undefined}
									error={minInvalid ? f.priceInvalid : undefined}
								/>
							</View>
							<View style={styles.priceField}>
								<TextField
									label={f.priceMax}
									value={maxText}
									onChangeText={setMaxText}
									keyboardType='number-pad'
									inputMode='numeric'
									maxLength={MAX_RUPEE_DIGITS}
									placeholder={facets?.price ? minorToRupees(facets.price.maxMinor) : undefined}
									error={maxInvalid ? f.priceInvalid : undefined}
								/>
							</View>
						</View>
					</View>
				) : null}

				{brands.length > 0 ? (
					<Section title={f.brand}>
						{brands.map((brand) => (
							<Chip
								key={brand.value}
								label={optionLabel(brand.label, brand.count)}
								selection='multiple'
								selected={draft.brands.includes(brand.value)}
								onPress={() => setDraft({ ...draft, brands: toggle(draft.brands, brand.value) })}
							/>
						))}
					</Section>
				) : null}

				{specs.map((spec) => (
					<Section key={spec.key} title={spec.label}>
						{spec.options.map((option) => {
							const selected = draft.specs[spec.key] ?? []
							return (
								<Chip
									key={option.value}
									label={optionLabel(specValueLabel(spec, option.value), option.count)}
									selection='multiple'
									selected={selected.includes(option.value)}
									onPress={() => {
										const next = toggle(selected, option.value)
										const specs = { ...draft.specs }
										if (next.length > 0) specs[spec.key] = next
										else delete specs[spec.key]
										setDraft({ ...draft, specs })
									}}
								/>
							)
						})}
					</Section>
				))}

				{showInStock || showPta ? (
					<View style={sectionStyles.section}>
						<AppText variant='label' accessibilityRole='header'>
							{f.trust}
						</AppText>
						{showInStock ? (
							<SwitchRow
								label={f.inStockOnly}
								value={draft.inStockOnly}
								onValueChange={(inStockOnly) => setDraft({ ...draft, inStockOnly })}
							/>
						) : null}
						{showPta ? (
							<SwitchRow
								label={f.ptaApprovedOnly}
								value={draft.ptaApprovedOnly}
								onValueChange={(ptaApprovedOnly) => setDraft({ ...draft, ptaApprovedOnly })}
							/>
						) : null}
					</View>
				) : null}

				{conditions.length > 0 ? (
					<Section title={f.condition}>
						{conditions.map(({ value, count }) => (
							<Chip
								key={value}
								label={optionLabel(copy.catalog.condition[value], count)}
								selection='multiple'
								selected={draft.conditions.includes(value)}
								onPress={() => setDraft({ ...draft, conditions: toggle(draft.conditions, value) })}
							/>
						))}
					</Section>
				) : null}

				{warranties.length > 0 ? (
					<Section title={f.warranty}>
						{warranties.map(({ value, count }) => (
							<Chip
								key={value}
								label={optionLabel(copy.catalog.warranty[value], count)}
								selection='multiple'
								selected={draft.warrantyTypes.includes(value)}
								onPress={() =>
									setDraft({ ...draft, warrantyTypes: toggle(draft.warrantyTypes, value) })
								}
							/>
						))}
					</Section>
				) : null}

				{ratings.length > 0 ? (
					<Section title={f.rating}>
						{ratings.map(({ value, count }) => (
							<Chip
								key={value}
								label={optionLabel(formatMessage(f.ratingAtLeast, { rating: value }), count)}
								selection='single'
								selected={draft.minRating === value}
								onPress={() =>
									setDraft({ ...draft, minRating: draft.minRating === value ? null : value })
								}
							/>
						))}
					</Section>
				) : null}
			</ScrollView>
			<View style={styles.footer}>
				<Button
					label={f.reset}
					variant='secondary'
					fullWidth={false}
					onPress={reset}
					style={styles.reset}
				/>
				<Button
					label={f.apply}
					fullWidth={false}
					disabled={minInvalid || maxInvalid}
					onPress={apply}
					style={styles.apply}
				/>
			</View>
		</SheetModal>
	)
}

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<View style={sectionStyles.section}>
			<AppText variant='label' accessibilityRole='header'>
				{title}
			</AppText>
			<View style={sectionStyles.chips}>{children}</View>
		</View>
	)
}

const sectionStyles = StyleSheet.create({
	section: { gap: spacing.md },
	chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
})

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		content: {
			gap: spacing.xl,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.xl,
		},
		priceRow: { flexDirection: 'row', gap: spacing.md },
		priceField: { flex: 1 },
		footer: {
			flexDirection: 'row',
			gap: spacing.md,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.md,
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: colors.border,
		},
		reset: { flex: 1 },
		apply: { flex: 2 },
	})
