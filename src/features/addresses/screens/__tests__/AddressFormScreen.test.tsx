import { fireEvent, screen } from '@testing-library/react-native'
import { useLocalSearchParams } from 'expo-router'

import { createAddress, listAddresses } from '@/features/addresses/services/addressService'
import { copy } from '@/i18n'
import { renderWithQueryClient } from '@/test-utils/renderWithQueryClient'

import { EditAddressScreen, NewAddressScreen } from '../AddressFormScreen'

jest.mock('expo-router', () => ({
	Stack: { Screen: () => null },
	router: { back: jest.fn() },
	useLocalSearchParams: jest.fn(() => ({})),
}))
jest.mock('@/features/auth/hooks/useCustomerId', () => ({ useCustomerId: () => 'user-a' }))
jest.mock('@/features/addresses/services/addressService', () => ({
	createAddress: jest.fn(),
	deleteAddress: jest.fn(),
	listAddresses: jest.fn(),
	makeDefaultAddress: jest.fn(),
	updateAddress: jest.fn(),
}))
jest.mock('@/features/catalog/services/deliveryService', () => ({
	getDeliveryEstimate: jest.fn(),
	listCities: jest.fn(),
}))

const t = copy.addresses.form
const v = copy.validation

describe('NewAddressScreen', () => {
	it('shows what is missing and saves nothing', async () => {
		jest.mocked(listAddresses).mockResolvedValue([])
		await renderWithQueryClient(<NewAddressScreen />)

		await fireEvent.press(await screen.findByRole('button', { name: t.save }))

		expect(await screen.findByText(v.recipientNameRequired)).toBeOnTheScreen()
		expect(screen.getByText(v.phoneRequired)).toBeOnTheScreen()
		expect(screen.getByText(v.areaRequired)).toBeOnTheScreen()
		expect(screen.getByText(v.streetRequired)).toBeOnTheScreen()
		expect(createAddress).not.toHaveBeenCalled()
	})

	it('rejects a number that is not a Pakistani mobile', async () => {
		jest.mocked(listAddresses).mockResolvedValue([])
		await renderWithQueryClient(<NewAddressScreen />)

		await fireEvent.changeText(await screen.findByLabelText(t.phone), '12345')
		await fireEvent.press(screen.getByRole('button', { name: t.save }))

		expect(await screen.findByText(v.phoneInvalid)).toBeOnTheScreen()
		expect(createAddress).not.toHaveBeenCalled()
	})
})

describe('EditAddressScreen', () => {
	it('treats an id that is not a uuid as an address that does not exist', async () => {
		jest.mocked(listAddresses).mockResolvedValue([])
		jest.mocked(useLocalSearchParams).mockReturnValueOnce({ id: 'not-an-id' })
		await renderWithQueryClient(<EditAddressScreen />)
		expect(screen.getByText(t.notFoundTitle)).toBeOnTheScreen()
	})
})
