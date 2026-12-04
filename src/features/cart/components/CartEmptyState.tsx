import { router } from 'expo-router'

import { Button, EmptyState } from '@/components/ui'
import { routes } from '@/config/routes'
import { copy } from '@/i18n'

export function CartEmptyState() {
	return (
		<EmptyState
			icon={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
			title={copy.cart.emptyTitle}
			description={copy.cart.emptyDescription}
			action={
				<Button label={copy.cart.startShopping} onPress={() => router.navigate(routes.shopHome)} />
			}
		/>
	)
}
