import { z } from 'zod'

import { copy, formatMessage } from '@/i18n'

import type { Address, AddressInput, AddressLabel, AddressPurpose, AddressSnapshot } from '../types'

// UX validation only; the database enforces the same limits (addresses migration).
const RECIPIENT_NAME_MIN_LENGTH = 2
export const RECIPIENT_NAME_MAX_LENGTH = 100
const AREA_LENGTH = { min: 2, max: 100 }
const STREET_LENGTH = { min: 3, max: 200 }
const LANDMARK_LENGTH = { min: 2, max: 100 }

const v = copy.validation

export const addressLabels = ['home', 'work', 'other'] as const satisfies readonly AddressLabel[]

const addressPurposes = ['checkout'] as const satisfies readonly AddressPurpose[]
/** The new-address form's `purpose` route param (untrusted input). */
export const addressPurposeSchema = z.enum(addressPurposes)

const addressLabelSchema = z.enum(addressLabels)

// Pakistani mobile numbers: +92 3xx xxxxxxx (delivery is Pakistan-only for now).
const PK_MOBILE_E164 = /^\+923\d{9}$/

// Spaces, brackets, dots, hyphens and the Unicode dashes phone keyboards and autofill insert.
const PHONE_SEPARATORS = /[\s().\-\u2010-\u2015\u2212]/g
// Arabic-Indic (U+0660–0669) and Eastern Arabic (U+06F0–06F9) digits, as Urdu keyboards type them.
const NON_LATIN_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g

/**
 * Accepts the ways buyers write a Pakistani mobile number (0300 1234567, 300-1234567,
 * +92 300 1234567, +92 0300 1234567, 0092…, 92…, in Latin or Urdu digits) and returns it in
 * E.164. Anything else is returned unchanged, so validation can reject it.
 */
export function normalizePakistaniMobile(input: string): string {
	const digits = input
		.replace(NON_LATIN_DIGITS, (digit) => String((digit.codePointAt(0) ?? 0) % 16))
		.replace(PHONE_SEPARATORS, '')
	const national = /^(?:\+92|0092|92)?0?(3\d{9})$/.exec(digits)?.[1]
	return national ? `+92${national}` : input.trim()
}

/** "0300 1234567": how Pakistani buyers read and type their own number. */
export function formatPakistaniMobile(e164: string): string {
	const national = /^\+92(3\d{2})(\d{7})$/.exec(e164)
	return national ? `0${national[1]} ${national[2]}` : e164
}

const lengthMessage = ({ min, max }: { min: number; max: number }) =>
	formatMessage(v.textLength, { min, max })

const requiredText = (required: string, limits: { min: number; max: number }) =>
	z
		.string()
		.trim()
		.min(1, required)
		.min(limits.min, lengthMessage(limits))
		.max(limits.max, lengthMessage(limits))

const optionalText = (pattern: z.ZodType<string, string>) =>
	z
		.string()
		.trim()
		.transform((value) => (value === '' ? null : value))
		.pipe(pattern.nullable())

/** The address form: text as typed in, `AddressInput` out. */
export const addressFormSchema = z
	.object({
		recipientName: z
			.string()
			.trim()
			.min(1, v.recipientNameRequired)
			.min(
				RECIPIENT_NAME_MIN_LENGTH,
				formatMessage(v.recipientNameTooShort, { min: RECIPIENT_NAME_MIN_LENGTH }),
			)
			.max(
				RECIPIENT_NAME_MAX_LENGTH,
				formatMessage(v.recipientNameTooLong, { max: RECIPIENT_NAME_MAX_LENGTH }),
			),
		phone: z
			.string()
			.trim()
			.min(1, v.phoneRequired)
			.transform(normalizePakistaniMobile)
			.pipe(z.string().regex(PK_MOBILE_E164, v.phoneInvalid)),
		cityId: z.string().min(1, v.cityRequired).pipe(z.uuid(v.cityRequired)),
		area: requiredText(v.areaRequired, AREA_LENGTH),
		street: requiredText(v.streetRequired, STREET_LENGTH),
		landmark: optionalText(
			z
				.string()
				.min(LANDMARK_LENGTH.min, lengthMessage(LANDMARK_LENGTH))
				.max(LANDMARK_LENGTH.max, lengthMessage(LANDMARK_LENGTH)),
		),
		postalCode: optionalText(z.string().regex(/^\d{5}$/, v.postalCodeInvalid)),
		label: addressLabelSchema,
		isDefault: z.boolean(),
	})
	.transform((values): AddressInput => ({
		label: values.label,
		recipientName: values.recipientName,
		phoneE164: values.phone,
		cityId: values.cityId,
		area: values.area,
		street: values.street,
		landmark: values.landmark,
		postalCode: values.postalCode,
		isDefault: values.isDefault,
	}))
export type AddressFormValues = z.input<typeof addressFormSchema>

export const emptyAddressForm: AddressFormValues = {
	recipientName: '',
	phone: '',
	cityId: '',
	area: '',
	street: '',
	landmark: '',
	postalCode: '',
	label: 'home',
	isDefault: false,
}

/** Starting values for editing a saved address. A withdrawn city must be chosen again. */
export function addressFormValues(address: Address): AddressFormValues {
	return {
		recipientName: address.recipientName,
		phone: formatPakistaniMobile(address.phoneE164),
		cityId: address.city?.id ?? '',
		area: address.area,
		street: address.street,
		landmark: address.landmark ?? '',
		postalCode: address.postalCode ?? '',
		label: address.label,
		isDefault: address.isDefault,
	}
}

const cityRefRowSchema = z.object({
	id: z.uuid(),
	name: z.string().min(1),
	province: z.string().min(1),
})

const addressFieldsRowSchema = {
	id: z.uuid(),
	label: addressLabelSchema,
	recipient_name: z.string().min(1),
	phone_e164: z.string().min(1),
	area: z.string().min(1),
	street: z.string().min(1),
	landmark: z.string().nullable(),
	postal_code: z.string().nullable(),
}

/** Columns read by the address service; the city is null when it is no longer served (RLS). */
export const ADDRESS_COLUMNS =
	'id, label, recipient_name, phone_e164, area, street, landmark, postal_code, is_default, city:cities(id, name, province)'

export const addressRowSchema = z.object({
	...addressFieldsRowSchema,
	is_default: z.boolean(),
	city: cityRefRowSchema.nullable(),
})
export type AddressRow = z.infer<typeof addressRowSchema>
export const addressListRowSchema = z.array(addressRowSchema)

/** The address copy inside a checkout quote or a placed checkout. */
export const addressSnapshotRowSchema = z.object({
	...addressFieldsRowSchema,
	city: cityRefRowSchema,
})
export type AddressSnapshotRow = z.infer<typeof addressSnapshotRowSchema>

const toDetails = (row: AddressSnapshotRow | AddressRow) => ({
	id: row.id,
	label: row.label,
	recipientName: row.recipient_name,
	phoneE164: row.phone_e164,
	area: row.area,
	street: row.street,
	landmark: row.landmark,
	postalCode: row.postal_code,
	city: row.city,
})

export const toAddress = (row: AddressRow): Address => ({
	...toDetails(row),
	isDefault: row.is_default,
})

export const toAddressSnapshot = (row: AddressSnapshotRow): AddressSnapshot => toDetails(row)
