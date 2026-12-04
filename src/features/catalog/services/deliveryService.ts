import { supabase } from '@/lib/supabase/client'
import { unwrap, unwrapAs } from '@/lib/supabase/result'

import { deliveryEstimateRowSchema } from '../schemas/catalogSchemas'
import type { City, DeliveryEstimate } from '../types'

export async function listCities(signal: AbortSignal): Promise<City[]> {
	const rows = unwrap(
		await supabase
			.from('cities')
			.select('id, name, province, cod_available')
			.order('name')
			.order('province')
			.abortSignal(signal),
	)
	return (rows ?? []).map((row) => ({
		id: row.id,
		name: row.name,
		province: row.province,
		codAvailable: row.cod_available,
	}))
}

/** Null when the city is unknown or no longer served. Dates and fee come from the server. */
export async function getDeliveryEstimate(
	cityId: string,
	signal: AbortSignal,
): Promise<DeliveryEstimate | null> {
	const row = unwrapAs(
		await supabase.rpc('delivery_estimate', { p_city_id: cityId }).abortSignal(signal),
		deliveryEstimateRowSchema,
	)
	if (!row) return null
	return {
		city: row.city,
		earliestDate: row.min_date,
		latestDate: row.max_date,
		feeMinor: row.fee_minor,
		freeOverMinor: row.free_over_minor,
		currency: row.currency,
		codAvailable: row.cod_available,
	}
}
