import { ScreenHeader } from '@/components/shared/ScreenHeader'
import { EmptyState, Screen } from '@/components/ui'
import { SignOutButton } from '@/features/auth/components/SignOutButton'
import { useGreeting } from '@/features/auth/hooks/useGreeting'
import { copy } from '@/i18n'

export function VendorHomeScreen() {
	const greeting = useGreeting()
	return (
		<Screen scroll footer={<SignOutButton />}>
			<ScreenHeader eyebrow={copy.vendor.home.eyebrow} title={greeting} />
			<EmptyState
				icon={{ ios: 'storefront', android: 'storefront', web: 'storefront' }}
				title={copy.vendor.home.emptyTitle}
				description={copy.vendor.home.emptyDescription}
			/>
		</Screen>
	)
}
