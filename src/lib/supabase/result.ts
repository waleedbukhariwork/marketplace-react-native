import type { z } from 'zod'

import { copy } from '@/i18n'
import { AppError, INVALID_RESPONSE_CODE, toAppError } from '@/lib/errors'

/** Every Supabase call in a service goes through one of these, so all failures become AppErrors. */
export function throwIfError(error: unknown, httpStatus?: number): void {
	if (error) throw toAppError(error, httpStatus)
}

export function unwrap<T>({
	data,
	error,
	status,
}: {
	data: T
	error: unknown
	status?: number
}): T {
	throwIfError(error, status)
	return data
}

/**
 * For untyped results (RPCs returning `jsonb`): validates the payload at the boundary, so a
 * server change surfaces as one reported error instead of a crash deep in the UI.
 */
export function unwrapAs<S extends z.ZodType>(
	response: { data: unknown; error: unknown; status?: number },
	schema: S,
): z.output<S> {
	throwIfError(response.error, response.status)
	const parsed = schema.safeParse(response.data)
	if (!parsed.success) {
		throw new AppError('Response did not match the expected shape', {
			kind: 'unexpected',
			userMessage: copy.errors.generic,
			code: INVALID_RESPONSE_CODE,
			cause: parsed.error,
		})
	}
	return parsed.data
}
