import { copy, formatMessage } from '@/i18n'

import { formatPakistaniMobile } from '../schemas/addressSchemas'
import type { AddressDetails } from '../types'

const t = copy.addresses

/** "House 12, Street 4, DHA Phase 5, Lahore": the line couriers read. */
export function addressLine(address: AddressDetails): string {
	return address.city
		? formatMessage(t.line, { street: address.street, area: address.area, city: address.city.name })
		: formatMessage(t.lineNoCity, { street: address.street, area: address.area })
}

/** "Near Jamia Masjid · 0300 1234567", or the phone alone. */
export function addressDetailsLine(address: AddressDetails): string {
	const phone = formatPakistaniMobile(address.phoneE164)
	return address.landmark ? formatMessage(t.details, { landmark: address.landmark, phone }) : phone
}
