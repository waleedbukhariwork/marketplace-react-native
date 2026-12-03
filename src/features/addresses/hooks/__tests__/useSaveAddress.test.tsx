import { act, renderHook } from '@testing-library/react-native'

import { createAddress, updateAddress } from '@/features/addresses/services/addressService'
import type { Address, AddressInput } from '@/features/addresses/types'
import { createTestQueryClient } from '@/test-utils/queryClients'
import { queryClientWrapper } from '@/test-utils/queryClientWrapper'

import { useOnAddressCreated, useSaveAddress } from '../useAddresses'

jest.mock('@/features/addresses/services/addressService', () => ({
	createAddress: jest.fn(),
	updateAddress: jest.fn(),
	listAddresses: jest.fn(),
	makeDefaultAddress: jest.fn(),
	deleteAddress: jest.fn(),
}))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-1' }))

const ADDRESS_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d'
const input = { recipientName: 'Ayesha Khan' } as AddressInput
const saved = { id: ADDRESS_ID } as Address
const queryClient = createTestQueryClient()

afterEach(() => queryClient.clear())

async function renderSave() {
	const onCreated = jest.fn()
	const { result } = await renderHook(
		() => {
			useOnAddressCreated('checkout', onCreated)
			return useSaveAddress()
		},
		{ wrapper: queryClientWrapper(queryClient) },
	)
	return { save: result, onCreated }
}

describe('useSaveAddress', () => {
	it('announces a new address, so the screen that asked for it can select it', async () => {
		jest.mocked(createAddress).mockResolvedValue(saved)
		const { save, onCreated } = await renderSave()
		await act(async () => {
			await save.current.mutateAsync({ input, purpose: 'checkout' })
		})
		expect(onCreated).toHaveBeenCalledWith(ADDRESS_ID)
	})

	it('does not announce an address added another way (Manage addresses)', async () => {
		jest.mocked(createAddress).mockResolvedValue(saved)
		const { save, onCreated } = await renderSave()
		await act(async () => {
			await save.current.mutateAsync({ input })
		})
		expect(onCreated).not.toHaveBeenCalled()
	})

	it('does not announce an edited address', async () => {
		jest.mocked(updateAddress).mockResolvedValue(saved)
		const { save, onCreated } = await renderSave()
		await act(async () => {
			await save.current.mutateAsync({ id: ADDRESS_ID, input })
		})
		expect(onCreated).not.toHaveBeenCalled()
	})
})
