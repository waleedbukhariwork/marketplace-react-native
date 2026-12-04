import { StyleSheet, View } from 'react-native'

import { AppText, Badge } from '@/components/ui'
import { copy } from '@/i18n'
import { spacing } from '@/theme'

import { addressDetailsLine, addressLine } from './addressLabels'
import type { AddressDetails } from '../types'

const t = copy.addresses

export interface AddressSummaryProps {
	address: AddressDetails
	isDefault?: boolean
}

/** Recipient, label, street line and contact line; warns when the city is no longer served. */
export function AddressSummary({ address, isDefault = false }: AddressSummaryProps) {
	return (
		<View style={styles.root}>
			<View style={styles.heading}>
				<AppText variant='bodyStrong'>{address.recipientName}</AppText>
				<Badge label={t.labels[address.label]} />
				{isDefault ? <Badge label={t.default} tone='primary' /> : null}
			</View>
			<AppText variant='callout'>{addressLine(address)}</AppText>
			<AppText variant='caption' color='textSecondary'>
				{addressDetailsLine(address)}
			</AppText>
			{address.city ? null : (
				<AppText variant='caption' color='danger'>
					{t.cityUnavailable}
				</AppText>
			)}
		</View>
	)
}

const styles = StyleSheet.create({
	root: { gap: spacing.xxs, flexShrink: 1 },
	heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
})
