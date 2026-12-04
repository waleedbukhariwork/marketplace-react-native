import { SymbolView } from 'expo-symbols'
import { useState } from 'react'
import { Pressable, StyleSheet } from 'react-native'

import { AppText, FieldFrame, useFieldBoxStyle } from '@/components/ui'
import { CityPickerSheet } from '@/features/catalog/components/CityPickerSheet'
import { useCities } from '@/features/catalog/hooks/useDelivery'
import { copy, formatMessage } from '@/i18n'
import { layout, motion, spacing, useTheme } from '@/theme'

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
	const { colors } = useTheme()
	const [open, setOpen] = useState(false)
	const cities = useCities({ enabled: open || value !== '' })
	const city = cities.data?.find((candidate) => candidate.id === value) ?? null
	const box = useFieldBoxStyle({ invalid: Boolean(error) })

	return (
		<FieldFrame label={t.city} error={error}>
			<Pressable
				accessibilityRole='button'
				accessibilityLabel={
					city ? formatMessage(t.cityButtonLabel, { city: city.name }) : t.chooseCity
				}
				accessibilityHint={error}
				onPress={() => setOpen(true)}
				style={({ pressed }) => [box, styles.field, pressed && styles.pressed]}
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
			{open ? (
				<CityPickerSheet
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
		</FieldFrame>
	)
}

const styles = StyleSheet.create({
	field: { gap: spacing.sm, paddingEnd: spacing.lg },
	value: { flex: 1 },
	pressed: { opacity: motion.pressedOpacity },
})
