import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form'

import { OtpInput, type OtpInputProps } from '@/components/ui'
import { appConfig } from '@/config/app'

export interface FormOtpFieldProps<T extends FieldValues> extends Omit<
	OtpInputProps,
	'value' | 'onChangeText' | 'onBlur' | 'error' | 'ref' | 'length'
> {
	control: Control<T>
	name: FieldPath<T>
}

/** The one-time-code field for every code screen; its length always matches the server's. */
export function FormOtpField<T extends FieldValues>({
	control,
	name,
	...props
}: FormOtpFieldProps<T>) {
	return (
		<Controller
			control={control}
			name={name}
			render={({ field: { value, onChange, onBlur, ref }, fieldState: { error } }) => (
				<OtpInput
					{...props}
					ref={ref}
					length={appConfig.auth.otpLength}
					value={typeof value === 'string' ? value : ''}
					onChangeText={onChange}
					onBlur={onBlur}
					error={error?.message}
				/>
			)}
		/>
	)
}
