import { ScreenHeader } from '@/components/shared/ScreenHeader'
import { EmptyState, Screen } from '@/components/ui'
import { SignOutButton } from '@/features/auth/components/SignOutButton'
import { useGreeting } from '@/features/auth/hooks/useGreeting'
import { copy } from '@/i18n'

export function CustomerHomeScreen() {
	const greeting = useGreeting()
	return (
		<Screen scroll footer={<SignOutButton />}>
			<ScreenHeader eyebrow={copy.customer.home.eyebrow} title={greeting} />
			<EmptyState
				icon={{ ios: 'laptopcomputer.and.iphone', android: 'devices', web: 'devices' }}
				title={copy.customer.home.emptyTitle}
				description={copy.customer.home.emptyDescription}
			/>
		</Screen>
	)
}
