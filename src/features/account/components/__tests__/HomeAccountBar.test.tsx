import { fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'

import { routes } from '@/config/routes'
import type { AppRoute } from '@/features/auth/navigation/resolveAppRoute'

import { HomeAccountBar } from '../HomeAccountBar'

let mockRoute: AppRoute = 'customer'
let mockFullName: string | null = 'Waleed Bukhari'

jest.mock('expo-router', () => ({ router: { navigate: jest.fn(), push: jest.fn() } }))
jest.mock('@/features/auth/hooks/useAppRoute', () => ({ useAppRoute: () => mockRoute }))
jest.mock('@/features/auth/providers/AuthProvider', () => ({
	useAuth: () => ({ user: { id: 'u1', email: 'buyer@example.com' } }),
}))
jest.mock('@/features/auth/hooks/useOwnProfile', () => ({
	useOwnProfile: () => ({ data: { full_name: mockFullName }, isSuccess: true }),
}))

beforeEach(() => {
	mockRoute = 'customer'
	mockFullName = 'Waleed Bukhari'
})

it('greets a customer by name and opens their account', async () => {
	await render(<HomeAccountBar />)

	expect(screen.getByText('Waleed Bukhari')).toBeOnTheScreen()
	expect(screen.getByText('WB', { includeHiddenElements: true })).toBeOnTheScreen()
	await fireEvent.press(screen.getByRole('button', { name: 'Welcome back, Waleed Bukhari' }))
	expect(router.navigate).toHaveBeenCalledWith(routes.shopAccount)
})

it('greets a customer without a name without showing a blank line', async () => {
	mockFullName = '   '
	await render(<HomeAccountBar />)

	expect(screen.getByRole('button', { name: 'Welcome back' })).toBeOnTheScreen()
	expect(screen.getByText('B', { includeHiddenElements: true })).toBeOnTheScreen()
})

it('offers a guest sign-in next to the brand', async () => {
	mockRoute = 'guest'
	await render(<HomeAccountBar />)

	expect(screen.getByRole('header', { name: 'Electra' })).toBeOnTheScreen()
	await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }))
	expect(router.push).toHaveBeenCalledWith(routes.signIn)
})

it('shows only the brand while the signed-in role is still resolving', async () => {
	mockRoute = 'resolving'
	await render(<HomeAccountBar />)

	expect(screen.getByRole('header', { name: 'Electra' })).toBeOnTheScreen()
	expect(screen.queryByRole('button', { name: 'Sign in' })).not.toBeOnTheScreen()
})
