import type { ComponentType } from 'react'
import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'

import { PasswordField, TextField, type TextFieldProps } from '@/components/ui'
import { copy } from '@/i18n'

export interface FormFieldProps<T extends FieldValues> extends Omit<
	TextFieldProps,
	'value' | 'onChangeText' | 'onBlur' | 'error' | 'ref'
> {
	control: Control<T>
	name: FieldPath<T>
}

function bindField(Field: ComponentType<TextFieldProps>) {
	return function FormField<T extends FieldValues>({ control, name, ...props }: FormFieldProps<T>) {
		return (
			<Controller
				control={control}
				name={name}
				render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
					<Field
						{...props}
						ref={ref}
						value={typeof value === 'string' ? value : ''}
						onChangeText={onChange}
						onBlur={onBlur}
						error={error?.message}
					/>
				)}
			/>
		)
	}
}

export const FormTextField = bindField(TextField)
const FormSecureField = bindField(PasswordField)

export function FormEmailField<T extends FieldValues>({
	label = copy.common.email,
	...props
}: Omit<FormFieldProps<T>, 'label'> & { label?: string }) {
	return (
		<FormTextField
			label={label}
			placeholder={copy.common.emailPlaceholder}
			keyboardType='email-address'
			autoCapitalize='none'
			autoCorrect={false}
			autoComplete='email'
			textContentType='emailAddress'
			{...props}
		/>
	)
}

export interface FormPasswordFieldProps<T extends FieldValues> extends FormFieldProps<T> {
	/** `current` for sign-in, `new` when choosing a password (enables strong-password suggestions). */
	purpose: 'current' | 'new'
}

export function FormPasswordField<T extends FieldValues>({
	purpose,
	...props
}: FormPasswordFieldProps<T>) {
	return (
		<FormSecureField
			autoComplete={purpose === 'new' ? 'new-password' : 'current-password'}
			textContentType={purpose === 'new' ? 'newPassword' : 'password'}
			{...props}
		/>
	)
}

export function FormCodeField<T extends FieldValues>(props: FormFieldProps<T>) {
	return (
		<FormTextField
			keyboardType='number-pad'
			autoComplete='one-time-code'
			textContentType='oneTimeCode'
			maxLength={10}
			{...props}
		/>
	)
}
