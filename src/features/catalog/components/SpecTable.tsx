import { StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'
import { spacing, useThemedStyles, type Theme } from '@/theme'

import { specValueText } from './productLabels'
import type { SpecEntry } from '../types'

/** Label and value rows. Both columns wrap, so the largest text sizes never cut a value off. */
export function SpecTable({ specs }: { specs: readonly SpecEntry[] }) {
	const styles = useThemedStyles(createStyles)
	return (
		<View>
			{specs.map((spec) => {
				const value = specValueText(spec)
				return (
					<View
						key={spec.key}
						style={styles.row}
						accessible
						accessibilityLabel={formatMessage(copy.catalog.product.specs.row, {
							label: spec.label,
							value,
						})}
					>
						<AppText variant='callout' color='textSecondary' style={styles.label}>
							{spec.label}
						</AppText>
						<AppText variant='callout' style={styles.value}>
							{value}
						</AppText>
					</View>
				)
			})}
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		row: {
			flexDirection: 'row',
			alignItems: 'flex-start',
			gap: spacing.md,
			paddingVertical: spacing.md,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		label: { flex: 2 },
		value: { flex: 3 },
	})
