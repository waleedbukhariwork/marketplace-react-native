import { NativeTabs } from 'expo-router/native-tabs'

import { useCartCount } from '@/features/cart/hooks/useCart'
import { copy, formatBadgeCount } from '@/i18n'
import { useTheme } from '@/theme'

const t = copy.shop.tabs

export default function ShopTabsLayout() {
	const { colors } = useTheme()
	const cartCount = useCartCount()
	return (
		<NativeTabs tintColor={colors.primary}>
			<NativeTabs.Trigger name='index'>
				<NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md='home' />
				<NativeTabs.Trigger.Label>{t.home}</NativeTabs.Trigger.Label>
			</NativeTabs.Trigger>
			<NativeTabs.Trigger name='categories'>
				<NativeTabs.Trigger.Icon
					sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }}
					md='grid_view'
				/>
				<NativeTabs.Trigger.Label>{t.categories}</NativeTabs.Trigger.Label>
			</NativeTabs.Trigger>
			<NativeTabs.Trigger name='cart'>
				<NativeTabs.Trigger.Icon
					sf={{ default: 'cart', selected: 'cart.fill' }}
					md='shopping_cart'
				/>
				<NativeTabs.Trigger.Label>{t.cart}</NativeTabs.Trigger.Label>
				<NativeTabs.Trigger.Badge hidden={cartCount === 0}>
					{formatBadgeCount(cartCount)}
				</NativeTabs.Trigger.Badge>
			</NativeTabs.Trigger>
			<NativeTabs.Trigger name='account'>
				<NativeTabs.Trigger.Icon sf={{ default: 'person', selected: 'person.fill' }} md='person' />
				<NativeTabs.Trigger.Label>{t.account}</NativeTabs.Trigger.Label>
			</NativeTabs.Trigger>
		</NativeTabs>
	)
}
