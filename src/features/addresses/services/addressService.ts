import { copy } from '@/i18n'
import { AppError, toAppError } from '@/lib/errors'
import { supabase } from '@/lib/supabase/client'
import { throwIfError, unwrapAs } from '@/lib/supabase/result'

import {
	ADDRESS_COLUMNS,
	addressListRowSchema,
	addressRowSchema,
	toAddress,
} from '../schemas/addressSchemas'
import type { Address, AddressInput } from '../types'

// Owner, country and timestamps are never sent: the database sets them (no column grants).
const toWritableRow = (input: AddressInput) => ({
	label: input.label,
	recipient_name: input.recipientName,
	phone_e164: input.phoneE164,
	city_id: input.cityId,
	area: input.area,
	street: input.street,
	landmark: input.landmark,
	postal_code: input.postalCode,
	is_default: input.isDefault,
})

/** The caller's addresses (RLS), default first, then the most recently edited. */
export async function listAddresses(signal: AbortSignal): Promise<Address[]> {
	const rows = unwrapAs(
		await supabase
			.from('addresses')
			.select(ADDRESS_COLUMNS)
			.order('is_default', { ascending: false })
			.order('updated_at', { ascending: false })
			.order('id')
			.abortSignal(signal),
		addressListRowSchema,
	)
	return rows.map(toAddress)
}

// Only a policy check refuses a buyer's own row, and it admits only served cities; any other
// 42501 (a missing grant) stays a permission error.
const POLICY_REFUSAL = /^new row violates row-level security policy/

function toSavedAddress(response: { data: unknown; error: unknown }): Address {
	const error = response.error ? toAppError(response.error) : null
	if (error?.code === '42501' && POLICY_REFUSAL.test(error.message)) {
		throw new AppError('Address city is not served', {
			kind: 'validation',
			userMessage: copy.errors.cityNotServed,
			code: error.code,
			cause: error,
		})
	}
	return toAddress(unwrapAs(response, addressRowSchema))
}

/** Fails with a validation error if the city is no longer served. */
export async function createAddress(input: AddressInput): Promise<Address> {
	return toSavedAddress(
		await supabase.from('addresses').insert(toWritableRow(input)).select(ADDRESS_COLUMNS).single(),
	)
}

/** Fails with `not_found` if not the caller's, or a validation error if the city is withdrawn. */
export async function updateAddress(id: string, input: AddressInput): Promise<Address> {
	return toSavedAddress(
		await supabase
			.from('addresses')
			.update(toWritableRow(input))
			.eq('id', id)
			.select(ADDRESS_COLUMNS)
			.single(),
	)
}

/** The database moves the default from the previous address in the same transaction. */
export async function makeDefaultAddress(id: string): Promise<void> {
	const { error } = await supabase.from('addresses').update({ is_default: true }).eq('id', id)
	throwIfError(error)
}

/** Deleting the default promotes the most recently edited remaining address (database). */
export async function deleteAddress(id: string): Promise<void> {
	const { error } = await supabase.from('addresses').delete().eq('id', id)
	throwIfError(error)
}
