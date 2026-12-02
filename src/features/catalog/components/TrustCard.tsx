import { AppText } from '@/components/ui'
import { copy } from '@/i18n'

import { InfoCard } from './InfoCard'
import { InfoRow } from './InfoRow'
import { conditionLabel, warrantyTitle } from './productLabels'
import type { ProductDetail } from '../types'

const t = copy.catalog.product

type TrustCardProps = Pick<ProductDetail, 'warranty' | 'ptaStatus' | 'condition' | 'conditionGrade'>

/** Warranty, PTA approval and condition: the facts buyers here check before trusting a listing. */
export function TrustCard({ warranty, ptaStatus, condition, conditionGrade }: TrustCardProps) {
	const conditionDescription =
		condition === 'refurbished'
			? conditionGrade
				? t.condition.grade[conditionGrade]
				: null
			: t.condition[condition]

	return (
		<InfoCard>
			<InfoRow icon={{ ios: 'checkmark.shield', android: 'verified_user', web: 'verified_user' }}>
				<AppText variant='bodyStrong'>{warrantyTitle(warranty)}</AppText>
				<AppText variant='caption' color='textSecondary'>
					{t.warranty.description[warranty.months === 0 ? 'none' : warranty.type]}
				</AppText>
			</InfoRow>
			{ptaStatus === 'not_required' ? null : (
				<InfoRow
					icon={
						ptaStatus === 'approved'
							? { ios: 'simcard', android: 'sim_card', web: 'sim_card' }
							: {
									ios: 'exclamationmark.triangle',
									android: 'warning',
									web: 'warning',
								}
					}
				>
					<AppText
						variant='bodyStrong'
						color={ptaStatus === 'approved' ? 'textPrimary' : 'warning'}
					>
						{ptaStatus === 'approved' ? t.pta.approved : t.pta.non_pta}
					</AppText>
					<AppText variant='caption' color='textSecondary'>
						{ptaStatus === 'approved' ? t.pta.approvedDescription : t.pta.nonPtaDescription}
					</AppText>
				</InfoRow>
			)}
			<InfoRow icon={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}>
				<AppText variant='bodyStrong'>{conditionLabel({ condition, conditionGrade })}</AppText>
				{conditionDescription ? (
					<AppText variant='caption' color='textSecondary'>
						{conditionDescription}
					</AppText>
				) : null}
			</InfoRow>
		</InfoCard>
	)
}
