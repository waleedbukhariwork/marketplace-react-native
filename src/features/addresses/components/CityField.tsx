import { SymbolView } from 'expo-symbols'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { CityPickerSheet } from '@/features/catalog/components/CityPickerSheet'
import { useCities } from '@/features/catalog/hooks/useDelivery'
import { copy, formatMessage } from '@/i18n'
import { layout, motion, radius, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

const t = copy.addresses.form

export interface CityFieldProps {
	/** A served city's id, or '' when none is chosen. */
	value: string
	onChange: (cityId: string) => void
	onBlur?: () => void
	error?: string
}

/** A form field that opens the served-cities picker; delivery dates and fees follow the city. */
export function CityField({ value, onChange, onBlur, error }: CityFieldProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const [open, setOpen] = useState(false)
	const cities = useCities({ enabled: open || value !== '' })
	const city = cities.data?.find((candidate) => candidate.id === value) ?? null

	return (
		<View style={styles.container}>
			<AppText variant='label' importantForAccessibility='no'>
				{t.city}
			</AppText>
			<Pressable
				accessibilityRole='button'
				accessibilityLabel={
					city ? formatMessage(t.cityButtonLabel, { city: city.name }) : t.chooseCity
				}
				accessibilityHint={error}
				onPress={() => setOpen(true)}
				style={({ pressed }) => [
					styles.field,
					error ? styles.fieldError : null,
					pressed && styles.pressed,
				]}
			>
				<AppText variant='body' color={city ? 'textPrimary' : 'textTertiary'} style={styles.value}>
					{city ? city.name : t.chooseCity}
				</AppText>
				<SymbolView
					name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
					size={layout.iconSize.sm}
					tintColor={colors.textSecondary}
				/>
			</Pressable>
			{error ? (
				<AppText variant='caption' color='danger' accessibilityRole='alert'>
					{error}
				</AppText>
			) : null}
			{open ? (
				<CityPickerSheet
					cities={cities}
					selectedId={value === '' ? null : value}
					onClose={() => {
						setOpen(false)
						onBlur?.()
					}}
					onSelect={(selected) => {
						onChange(selected.id)
						setOpen(false)
					}}
				/>
			) : null}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		container: { gap: spacing.xs + spacing.xxs },
		field: {
			minHeight: layout.controlHeight,
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.sm,
			paddingHorizontal: spacing.lg,
			borderWidth: 1,
			borderColor: colors.borderStrong,
			borderRadius: radius.md,
			backgroundColor: colors.surfaceElevated,
		},
		fieldError: { borderColor: colors.danger },
		value: { flex: 1 },
		pressed: { opacity: motion.pressedOpacity },
	})
