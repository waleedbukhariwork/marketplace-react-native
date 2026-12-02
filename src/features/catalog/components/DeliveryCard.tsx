import { StyleSheet, View } from 'react-native'

import { QueryStateView } from '@/components/shared/QueryStateView'
import { AppText, Chip, Skeleton } from '@/components/ui'
import { copy, formatDateRange, formatMessage } from '@/i18n'
import { spacing } from '@/theme'

import { InfoCard } from './InfoCard'
import { InfoRow } from './InfoRow'
import { deliveryFeeText, freeOverText } from './productLabels'
import type { useCities, useDeliveryEstimate } from '../hooks/useDelivery'
import type { DeliveryEstimate } from '../types'

const t = copy.catalog.product.delivery

export interface DeliveryCardProps {
	cityId: string | null
	cities: ReturnType<typeof useCities>
	estimate: ReturnType<typeof useDeliveryEstimate>
	onChooseCity: () => void
}

export function DeliveryCard({ cityId, cities, estimate, onChooseCity }: DeliveryCardProps) {
	const cityName =
		estimate.data?.city.name ?? cities.data?.find((city) => city.id === cityId)?.name ?? null

	return (
		<InfoCard>
			<AppText variant='headline' accessibilityRole='header'>
				{t.title}
			</AppText>
			<Chip
				label={
					cityId !== null && cityName
						? formatMessage(t.deliverTo, { city: cityName })
						: t.chooseCity
				}
				accessibilityHint={t.changeCityHint}
				onPress={onChooseCity}
			/>
			{cityId === null ? null : <EstimateRows estimate={estimate} cityName={cityName} />}
			<InfoRow icon={{ ios: 'arrow.uturn.backward', android: 'undo', web: 'undo' }}>
				<AppText variant='callout'>{t.returnsTitle}</AppText>
				<AppText variant='caption' color='textSecondary'>
					{t.returnsDescription}
				</AppText>
			</InfoRow>
		</InfoCard>
	)
}

function EstimateRows({
	estimate,
	cityName,
}: {
	estimate: ReturnType<typeof useDeliveryEstimate>
	cityName: string | null
}) {
	return (
		<QueryStateView
			query={estimate}
			inline
			errorTitle={t.loadFailed}
			showRefreshError={false}
			skeleton={
				<View style={styles.loading}>
					<Skeleton height={spacing.lg} width='70%' />
					<Skeleton height={spacing.lg} width='50%' />
				</View>
			}
		>
			{(data) =>
				data ? (
					<EstimateDetails data={data} />
				) : (
					<AppText variant='callout' color='textSecondary'>
						{cityName ? formatMessage(t.notDelivered, { city: cityName }) : t.notDeliveredUnnamed}
					</AppText>
				)
			}
		</QueryStateView>
	)
}

function EstimateDetails({ data }: { data: DeliveryEstimate }) {
	const threshold = freeOverText(data)
	return (
		<>
			<InfoRow icon={{ ios: 'shippingbox', android: 'local_shipping', web: 'local_shipping' }}>
				<AppText variant='bodyStrong'>
					{formatMessage(t.arrives, { range: formatDateRange(data.earliestDate, data.latestDate) })}
				</AppText>
				<AppText variant='callout'>{deliveryFeeText(data)}</AppText>
				{threshold ? (
					<AppText variant='caption' color='success'>
						{threshold}
					</AppText>
				) : null}
			</InfoRow>
			<InfoRow icon={{ ios: 'banknote', android: 'payments', web: 'payments' }}>
				<AppText variant='callout' color={data.codAvailable ? 'textPrimary' : 'warning'}>
					{data.codAvailable
						? t.codAvailable
						: formatMessage(t.codUnavailable, { city: data.city.name })}
				</AppText>
			</InfoRow>
		</>
	)
}

const styles = StyleSheet.create({
	loading: { gap: spacing.sm, alignItems: 'flex-start' },
})
