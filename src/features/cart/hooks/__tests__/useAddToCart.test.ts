import { act, renderHook } from '@testing-library/react-native'

import { copy } from '@/i18n'
import { AppError } from '@/lib/errors'

import { useAddToCart } from '../useAddToCart'

const mockAdd = jest.fn<Promise<void>, [string]>()

jest.mock('../useCart', () => ({
	useCartActions: () => ({ add: mockAdd, setQuantity: jest.fn(), isUpdating: false }),
}))

beforeEach(() => mockAdd.mockReset())

describe('useAddToCart', () => {
	it('sends one add for a double tap while the request is in flight', async () => {
		let finish: () => void = () => {}
		mockAdd.mockImplementation(() => new Promise<void>((resolve) => (finish = resolve)))
		const { result } = await renderHook(() => useAddToCart())

		// Both taps use the handler from before the re-render, as a fast double tap does.
		const { add } = result.current
		await act(async () => {
			add('variant-1')
			add('variant-1')
		})
		expect(mockAdd).toHaveBeenCalledTimes(1)

		await act(async () => finish())
		expect(result.current.addedVariantId).toBe('variant-1')
	})

	it('sends one add for a double tap when the add completes at once (guest cart)', async () => {
		mockAdd.mockResolvedValue(undefined)
		const { result } = await renderHook(() => useAddToCart())

		const { add } = result.current
		await act(async () => {
			add('variant-1')
			await Promise.resolve()
			add('variant-1')
		})
		await act(async () => result.current.add('variant-1'))

		expect(mockAdd).toHaveBeenCalledTimes(1)
		expect(result.current.addedVariantId).toBe('variant-1')
	})

	it('adds a different variant after one was added', async () => {
		mockAdd.mockResolvedValue(undefined)
		const { result } = await renderHook(() => useAddToCart())

		await act(async () => result.current.add('variant-1'))
		await act(async () => result.current.add('variant-2'))

		expect(mockAdd.mock.calls).toEqual([['variant-1'], ['variant-2']])
		expect(result.current.addedVariantId).toBe('variant-2')
	})

	it('shows the error and lets the buyer try again after a failure', async () => {
		mockAdd.mockRejectedValueOnce(
			new AppError('cart full', { kind: 'validation', userMessage: copy.errors.cartFull }),
		)
		const { result } = await renderHook(() => useAddToCart())

		await act(async () => result.current.add('variant-1'))
		expect(result.current.error).toBe(copy.errors.cartFull)
		expect(result.current.adding).toBe(false)
		expect(result.current.addedVariantId).toBeNull()

		mockAdd.mockResolvedValueOnce(undefined)
		await act(async () => result.current.add('variant-1'))
		expect(mockAdd).toHaveBeenCalledTimes(2)
		expect(result.current.error).toBeNull()
		expect(result.current.addedVariantId).toBe('variant-1')
	})
})
