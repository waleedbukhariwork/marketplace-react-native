import { act, renderHook } from '@testing-library/react-native'
import { z } from 'zod'

import { useZodForm } from '../useZodForm'

const schema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email('Invalid email')) })

describe('useZodForm', () => {
	it('submits parsed (transformed) values only when valid', async () => {
		const onValid = jest.fn()
		const { result } = await renderHook(() =>
			useZodForm(schema, { defaultValues: { email: ' A@B.CO ' } }),
		)
		await act(async () => result.current.submit(onValid)())
		expect(onValid).toHaveBeenCalledWith({ email: 'a@b.co' })
	})

	it('blocks submission and exposes field errors when invalid', async () => {
		const onValid = jest.fn()
		const { result } = await renderHook(() => {
			const form = useZodForm(schema, { defaultValues: { email: 'nope' } })
			void form.formState.errors // subscribe, as a rendering component would
			return form
		})
		await act(async () => result.current.submit(onValid)())
		expect(onValid).not.toHaveBeenCalled()
		expect(result.current.formState.errors.email?.message).toBe('Invalid email')
	})
})
