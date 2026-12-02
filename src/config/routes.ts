import type { Href } from 'expo-router'

export const routes = {
	root: '/',
	welcome: '/welcome',
	signIn: '/sign-in',
	signUp: '/sign-up',
	verifyEmail: '/verify-email',
	forgotPassword: '/forgot-password',
	resetPassword: '/reset-password',
	newPassword: '/new-password',
	accountIssue: '/account-issue',
	customerHome: '/customer',
	vendorHome: '/vendor',
} as const satisfies Record<string, Href>
