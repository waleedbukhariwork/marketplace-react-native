import type { Tables } from '@/lib/supabase/database.types'

export type NotificationTopic = 'orderUpdates' | 'priceDrops' | 'offers'

/** Whether the customer wants each kind of notification. */
export type NotificationPreferences = Record<NotificationTopic, boolean>

export type NotificationPreferencesRow = Pick<
	Tables<'notification_preferences'>,
	'order_updates' | 'price_drops' | 'offers'
>

export interface NotificationPreferenceChange {
	topic: NotificationTopic
	enabled: boolean
}
