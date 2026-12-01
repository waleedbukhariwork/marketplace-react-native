import { toAppError } from '@/lib/errors'

/** Every Supabase call in a service goes through one of these, so all failures become AppErrors. */
export function throwIfError(error: unknown): void {
	if (error) throw toAppError(error)
}

export function unwrap<T>({ data, error }: { data: T; error: unknown }): T {
	throwIfError(error)
	return data
}
