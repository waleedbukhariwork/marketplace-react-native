import { useState, type ReactNode } from 'react'
import { Modal, ScrollView, StyleSheet, Switch, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { AppText, Button, Chip, IconButton, TextField } from '@/components/ui'
import { copy, formatInteger, formatMessage } from '@/i18n'
import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

import { specValueLabel } from './filterLabels'
import {
	MAX_RUPEE_DIGITS,
	RATING_FILTERS,
	emptyFilters,
	minorToRupees,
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
		let min = minText === '' ? null : rupeesToMinor(minText)
		let max = maxText === '' ? null : rupeesToMinor(maxText)
		if (min !== null && max !== null && min > max) [min, max] = [max, min]
		onApply({ ...draft, minPriceMinor: min, maxPriceMinor: max })
	}

	const reset = () => {
		setDraft(emptyFilters(filters.categorySlug, filters.query, filters.exactQuery))
		setMinText('')
		setMaxText('')
	}

	return (
		<Modal visible animationType='slide' presentationStyle='pageSheet' onRequestClose={onClose}>
			<SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
				<View style={styles.header}>
					<AppText variant='headline' accessibilityRole='header' style={styles.headerTitle}>
						{f.title}
					</AppText>
					<IconButton
						icon={{ ios: 'xmark', android: 'close', web: 'close' }}
						accessibilityLabel={copy.common.close}
						onPress={onClose}
					/>
				</View>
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

					<View style={styles.section}>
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

					{facets && facets.brands.length > 0 ? (
						<Section title={f.brand}>
							{facets.brands.map((brand) => (
								<Chip
									key={brand.value}
									label={formatMessage(f.optionWithCount, {
										label: brand.label,
										count: formatInteger(brand.count),
									})}
									selection='multiple'
									selected={draft.brands.includes(brand.value)}
									onPress={() => setDraft({ ...draft, brands: toggle(draft.brands, brand.value) })}
								/>
							))}
						</Section>
					) : null}

					{facets?.specs.map((spec) => (
						<Section key={spec.key} title={spec.label}>
							{spec.options.map((option) => {
								const selected = draft.specs[spec.key] ?? []
								return (
									<Chip
										key={option.value}
										label={formatMessage(f.optionWithCount, {
											label: specValueLabel(spec, option.value),
											count: formatInteger(option.count),
										})}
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

					<View style={styles.section}>
						<AppText variant='label' accessibilityRole='header'>
							{f.trust}
						</AppText>
						<ToggleRow
							label={f.inStockOnly}
							value={draft.inStockOnly}
							onChange={(inStockOnly) => setDraft({ ...draft, inStockOnly })}
						/>
						<ToggleRow
							label={f.ptaApprovedOnly}
							value={draft.ptaApprovedOnly}
							onChange={(ptaApprovedOnly) => setDraft({ ...draft, ptaApprovedOnly })}
						/>
					</View>

					<Section title={f.condition}>
						{CONDITIONS.map((condition) => (
							<Chip
								key={condition}
								label={copy.catalog.condition[condition]}
								selection='multiple'
								selected={draft.conditions.includes(condition)}
								onPress={() =>
									setDraft({ ...draft, conditions: toggle(draft.conditions, condition) })
								}
							/>
						))}
					</Section>

					<Section title={f.warranty}>
						{WARRANTIES.map((warranty) => (
							<Chip
								key={warranty}
								label={copy.catalog.warranty[warranty]}
								selection='multiple'
								selected={draft.warrantyTypes.includes(warranty)}
								onPress={() =>
									setDraft({ ...draft, warrantyTypes: toggle(draft.warrantyTypes, warranty) })
								}
							/>
						))}
					</Section>

					<Section title={f.rating}>
						{RATING_FILTERS.map((rating) => (
							<Chip
								key={rating}
								label={formatMessage(f.ratingAtLeast, { rating })}
								selection='single'
								selected={draft.minRating === rating}
								onPress={() =>
									setDraft({ ...draft, minRating: draft.minRating === rating ? null : rating })
								}
							/>
						))}
					</Section>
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
			</SafeAreaView>
		</Modal>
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

function ToggleRow({
	label,
	value,
	onChange,
}: {
	label: string
	value: boolean
	onChange: (next: boolean) => void
}) {
	return (
		<View style={sectionStyles.toggle}>
			<AppText variant='body' style={sectionStyles.toggleLabel}>
				{label}
			</AppText>
			<Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
		</View>
	)
}

const sectionStyles = StyleSheet.create({
	section: { gap: spacing.md },
	chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
	toggle: {
		minHeight: layout.minTouchTarget,
		flexDirection: 'row',
		alignItems: 'center',
		gap: spacing.md,
	},
	toggleLabel: { flex: 1 },
})

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		header: {
			flexDirection: 'row',
			alignItems: 'center',
			paddingStart: layout.screenPaddingHorizontal,
			paddingEnd: spacing.sm,
			paddingVertical: spacing.sm,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		headerTitle: { flex: 1 },
		content: {
			gap: spacing.xl,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.xl,
		},
		section: { gap: spacing.md },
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
