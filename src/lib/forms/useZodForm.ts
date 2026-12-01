import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type DefaultValues, type FieldValues, type UseFormProps } from 'react-hook-form'
import type { z } from 'zod'

type ZodFormOptions<TInput extends FieldValues, TOutput extends FieldValues> = Omit<
	UseFormProps<TInput, unknown, TOutput>,
	'resolver' | 'defaultValues'
> & { defaultValues: DefaultValues<TInput> }

/**
 * The only way to create a form: Zod validation, consistent validation timing, and
 * `submit(onValid)` returning a press handler that validates first.
 */
export function useZodForm<TInput extends FieldValues, TOutput extends FieldValues>(
	schema: z.ZodType<TOutput, TInput>,
	options: ZodFormOptions<TInput, TOutput>,
) {
	const form = useForm<TInput, unknown, TOutput>({
		mode: 'onTouched',
		...options,
		resolver: zodResolver(schema),
	})
	const submit = (onValid: (values: TOutput) => void) => () =>
		void form.handleSubmit((values) => onValid(values))()
	return { ...form, submit }
}
