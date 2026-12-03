import type {
	NotificationPreferenceChange,
	NotificationPreferences,
	NotificationPreferencesRow,
	NotificationTopic,
} from '../types'

export const NOTIFICATION_TOPICS = [
	'orderUpdates',
	'priceDrops',
	'offers',
] as const satisfies readonly NotificationTopic[]

export const NOTIFICATION_PREFERENCE_COLUMNS = 'order_updates, price_drops, offers'

export const notificationTopicColumns = {
	orderUpdates: 'order_updates',
	priceDrops: 'price_drops',
	offers: 'offers',
} as const satisfies Record<NotificationTopic, keyof NotificationPreferencesRow>

// Mirrors the column defaults: a customer without a row has never changed a choice.
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
	orderUpdates: true,
	priceDrops: true,
	offers: false,
}

export function toNotificationPreferences(
	row: NotificationPreferencesRow | null,
): NotificationPreferences {
	if (!row) return DEFAULT_NOTIFICATION_PREFERENCES
	return { orderUpdates: row.order_updates, priceDrops: row.price_drops, offers: row.offers }
}

export function withPreferenceChange(
	preferences: NotificationPreferences,
	{ topic, enabled }: NotificationPreferenceChange,
): NotificationPreferences {
	return { ...preferences, [topic]: enabled }
}
