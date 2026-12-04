import type { CityRef } from '@/features/catalog/types'
import type { Database } from '@/lib/supabase/database.types'

export type AddressLabel = Database['public']['Enums']['address_label']

/** Why a new address is being added, when another screen asked for it (and will select it). */
export type AddressPurpose = 'checkout'

/** What every address view shows; saved addresses and placed-order snapshots share it. */
export interface AddressDetails {
	label: AddressLabel
	recipientName: string
	/** Personal data: shown to its owner, never logged. */
	phoneE164: string
	area: string
	street: string
	landmark: string | null
	postalCode: string | null
	/** Null once the city is no longer served. */
	city: CityRef | null
}

export interface Address extends AddressDetails {
	id: string
	isDefault: boolean
}

/** The address as it was when an order was placed or quoted. */
export interface AddressSnapshot extends AddressDetails {
	id: string
}

/** What the buyer can write; owner, country and timestamps are set by the server. */
export interface AddressInput {
	label: AddressLabel
	recipientName: string
	phoneE164: string
	cityId: string
	area: string
	street: string
	landmark: string | null
	postalCode: string | null
	isDefault: boolean
}
