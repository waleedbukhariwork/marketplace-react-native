import { copy, formatMessage, formatMoney } from '@/i18n'

import type { Cart, CartLine } from '../types'

const t = copy.cart

/** Why a line is not bought as asked, or null when it is. */
export function lineStatusText(line: CartLine): string | null {
	switch (line.status) {
		case 'ok':
			return null
		case 'quantity_reduced':
			return formatMessage(t.status.quantity_reduced, { count: line.purchasableQuantity })
		case 'out_of_stock':
			return t.status.out_of_stock
		case 'unavailable':
			return t.status.unavailable
	}
}

/** "Price went up from Rs 119,999 since you added it" (signed-in carts), or null. */
export function priceChangeText(line: CartLine, currency: Cart['currency']): string | null {
	const { addedPriceMinor, unitPriceMinor } = line
	if (addedPriceMinor === null || unitPriceMinor === null || addedPriceMinor === unitPriceMinor) {
		return null
	}
	return formatMessage(unitPriceMinor > addedPriceMinor ? t.priceUp : t.priceDown, {
		price: formatMoney(addedPriceMinor, currency),
	})
}

export interface StoreGroup {
	key: string
	storeName: string | null
	lines: CartLine[]
}

/**
 * Lines grouped by seller, in the order sellers first appear (each seller ships separately);
 * lines no longer sold come last, together.
 */
export function groupByStore(lines: readonly CartLine[]): StoreGroup[] {
	const groups = new Map<string, StoreGroup>()
	const unavailable: CartLine[] = []
	for (const line of lines) {
		if (!line.store) {
			unavailable.push(line)
			continue
		}
		const group = groups.get(line.store.id) ?? {
			key: line.store.id,
			storeName: line.store.name,
			lines: [],
		}
		group.lines.push(line)
		groups.set(line.store.id, group)
	}
	const ordered = [...groups.values()]
	if (unavailable.length > 0)
		ordered.push({ key: 'unavailable', storeName: null, lines: unavailable })
	return ordered
}
