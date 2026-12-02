import type { SymbolViewProps } from 'expo-symbols'

type SymbolName = SymbolViewProps['name']

// `categories.icon_key` is data; only keys listed here render their own symbol.
const ICONS: Record<string, SymbolName> = {
	phones: { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
	tablets: { ios: 'ipad', android: 'tablet', web: 'tablet' },
	laptops: { ios: 'laptopcomputer', android: 'laptop', web: 'laptop' },
	audio: { ios: 'headphones', android: 'headphones', web: 'headphones' },
	speakers: { ios: 'hifispeaker', android: 'speaker', web: 'speaker' },
	wearables: { ios: 'applewatch', android: 'watch', web: 'watch' },
	power: {
		ios: 'battery.100.bolt',
		android: 'battery_charging_full',
		web: 'battery_charging_full',
	},
	accessories: { ios: 'cable.connector', android: 'cable', web: 'cable' },
	appliances: { ios: 'air.conditioner.horizontal', android: 'ac_unit', web: 'ac_unit' },
	tv: { ios: 'tv', android: 'tv', web: 'tv' },
	gaming: { ios: 'gamecontroller', android: 'sports_esports', web: 'sports_esports' },
	cameras: { ios: 'camera', android: 'photo_camera', web: 'photo_camera' },
}

const FALLBACK: SymbolName = { ios: 'square.grid.2x2', android: 'category', web: 'category' }

export function categoryIcon(iconKey: string): SymbolName {
	return ICONS[iconKey] ?? FALLBACK
}
