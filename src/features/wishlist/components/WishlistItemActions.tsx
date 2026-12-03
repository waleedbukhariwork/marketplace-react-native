import { router } from 'expo-router'

import { AppText, Button, Column } from '@/components/ui'
import { hrefs, routes } from '@/config/routes'
import { useAddToCart } from '@/features/cart/hooks/useAddToCart'
import type { ProductCard } from '@/features/catalog/types'
import { copy, formatMessage } from '@/i18n'

const t = copy.wishlist

export interface WishlistItemActionsProps {
	product: ProductCard
	singleVariantId: string | null
}

/** One tap to the cart when the product has a single variant; otherwise the buyer chooses first. */
export function WishlistItemActions({ product, singleVariantId }: WishlistItemActionsProps) {
	const { add, adding, addedVariantId, error } = useAddToCart()

	if (!product.inStock) {
		return <Button label={t.outOfStock} variant='secondary' disabled />
	}
	if (singleVariantId === null) {
		return (
			<Button
				label={t.chooseOptions}
				accessibilityLabel={formatMessage(t.chooseOptionsLabel, { title: product.title })}
				variant='secondary'
				onPress={() => router.push(hrefs.product(product.slug))}
			/>
		)
	}
	return (
		<Column gap='xs'>
			{addedVariantId === singleVariantId ? (
				<Button
					label={t.viewCart}
					variant='secondary'
					onPress={() => router.navigate(routes.shopCart)}
				/>
			) : (
				<Button
					label={copy.cart.add}
					accessibilityLabel={formatMessage(t.addToCartLabel, { title: product.title })}
					loading={adding}
					onPress={() => add(singleVariantId)}
				/>
			)}
			{error ? (
				<AppText variant='caption' color='danger' accessibilityLiveRegion='polite'>
					{error}
				</AppText>
			) : null}
		</Column>
	)
}
