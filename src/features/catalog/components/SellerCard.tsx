import { AppText } from '@/components/ui'
import { copy, formatMessage } from '@/i18n'

import { InfoCard } from './InfoCard'
import { InfoRow } from './InfoRow'
import type { ProductDetail } from '../types'

const t = copy.catalog.product.seller

/** Who sells and ships the item. */
export function SellerCard({ store }: Pick<ProductDetail, 'store'>) {
	return (
		<InfoCard>
			<InfoRow icon={{ ios: 'storefront', android: 'storefront', web: 'storefront' }}>
				<AppText variant='bodyStrong'>{formatMessage(t.soldBy, { store: store.name })}</AppText>
				{store.city ? (
					<AppText variant='caption' color='textSecondary'>
						{formatMessage(t.shipsFrom, { city: store.city.name })}
					</AppText>
				) : null}
			</InfoRow>
		</InfoCard>
	)
}
