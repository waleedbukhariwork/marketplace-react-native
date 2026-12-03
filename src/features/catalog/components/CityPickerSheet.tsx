import { SymbolView } from 'expo-symbols'
import { useState } from 'react'
import { FlatList, Pressable, StyleSheet, View } from 'react-native'

import { QueryStateView } from '@/components/shared/QueryStateView'
import { SheetModal } from '@/components/shared/SheetModal'
import { AppText, EmptyState, Skeleton, TextField } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'
import { layout, motion, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { setBuyerCityId, useBuyerCityId } from '../hooks/buyerCity'
import { useCities } from '../hooks/useDelivery'
import type { City } from '../types'

const t = copy.catalog.product.cityPicker
const SKELETON_ROWS = 8

export interface CityPickerSheetProps {
	selectedId: string | null
	onSelect: (city: City) => void
	onClose: () => void
}

function matchCities(cities: readonly City[], needle: string): readonly City[] {
	return needle === ''
		? cities
		: cities.filter(
				(city) =>
					city.name.toLocaleLowerCase().includes(needle) ||
					city.province.toLocaleLowerCase().includes(needle),
			)
}

/** Mount only while open, so each opening starts with an empty search. */
export function CityPickerSheet({ selectedId, onSelect, onClose }: CityPickerSheetProps) {
	const cities = useCities()
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const [query, setQuery] = useState('')

	const needle = query.trim().toLocaleLowerCase()

	return (
		<SheetModal title={t.title} onClose={onClose}>
			<View style={styles.search}>
				<TextField
					label={t.search}
					value={query}
					onChangeText={setQuery}
					autoCorrect={false}
					autoCapitalize='words'
					returnKeyType='search'
				/>
			</View>
			<QueryStateView
				query={cities}
				errorTitle={t.loadFailedTitle}
				skeleton={
					<View style={styles.skeleton}>
						{Array.from({ length: SKELETON_ROWS }, (_, index) => (
							<Skeleton key={index} height={spacing.xl} width='60%' />
						))}
					</View>
				}
			>
				{(list) => (
					<FlatList
						data={matchCities(list, needle)}
						keyExtractor={(city) => city.id}
						keyboardShouldPersistTaps='handled'
						keyboardDismissMode='on-drag'
						accessibilityRole='radiogroup'
						ListEmptyComponent={
							<EmptyState
								icon={{ ios: 'mappin.slash', android: 'location_off', web: 'location_off' }}
								title={needle === '' ? t.emptyTitle : t.noMatchesTitle}
								description={needle === '' ? undefined : t.noMatchesDescription}
							/>
						}
						renderItem={({ item }) => {
							const selected = item.id === selectedId
							return (
								<Pressable
									accessibilityRole='radio'
									accessibilityState={{ checked: selected }}
									accessibilityLabel={formatMessage(t.cityLabel, {
										city: item.name,
										province: item.province,
									})}
									onPress={() => onSelect(item)}
									style={({ pressed }) => [styles.row, pressed && styles.pressed]}
								>
									<View style={styles.rowText}>
										<AppText variant='body'>{item.name}</AppText>
										<AppText variant='caption' color='textSecondary'>
											{item.province}
										</AppText>
									</View>
									{selected ? (
										<SymbolView
											name={{ ios: 'checkmark', android: 'check', web: 'check' }}
											size={layout.iconSize.md}
											tintColor={colors.primary}
										/>
									) : null}
								</Pressable>
							)
						}}
					/>
				)}
			</QueryStateView>
		</SheetModal>
	)
}

/** Sets the buyer's delivery city (product page, cart) and closes. */
export function BuyerCityPickerSheet({ onClose }: { onClose: () => void }) {
	const cityId = useBuyerCityId()
	return (
		<CityPickerSheet
			selectedId={cityId}
			onClose={onClose}
			onSelect={(city) => {
				setBuyerCityId(city.id)
				onClose()
			}}
		/>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		search: { paddingHorizontal: layout.screenPaddingHorizontal, paddingVertical: spacing.md },
		skeleton: { gap: spacing.lg, padding: layout.screenPaddingHorizontal },
		row: {
			minHeight: layout.minTouchTarget,
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.md,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.sm,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		rowText: { flex: 1 },
		pressed: { opacity: motion.pressedOpacity },
	})
