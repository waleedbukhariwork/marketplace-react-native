import { SymbolView } from 'expo-symbols'
import { useState } from 'react'
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { QueryStateView } from '@/components/shared/QueryStateView'
import { AppText, EmptyState, IconButton, Skeleton, TextField } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'
import { layout, motion, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import type { useCities } from '../hooks/useDelivery'
import type { City } from '../types'

const t = copy.catalog.product.cityPicker
const SKELETON_ROWS = 8

export interface CityPickerSheetProps {
	cities: ReturnType<typeof useCities>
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
export function CityPickerSheet({ cities, selectedId, onSelect, onClose }: CityPickerSheetProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const [query, setQuery] = useState('')

	const needle = query.trim().toLocaleLowerCase()

	return (
		<Modal visible animationType='slide' presentationStyle='pageSheet' onRequestClose={onClose}>
			<SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
				<View style={styles.header}>
					<AppText variant='headline' accessibilityRole='header' style={styles.headerTitle}>
						{t.title}
					</AppText>
					<IconButton
						icon={{ ios: 'xmark', android: 'close', web: 'close' }}
						accessibilityLabel={copy.common.close}
						onPress={onClose}
					/>
				</View>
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
			</SafeAreaView>
		</Modal>
	)
}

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
