import { supabase } from '@/lib/supabase/client'
import { unwrap } from '@/lib/supabase/result'

import {
	NOTIFICATION_PREFERENCE_COLUMNS,
	notificationTopicColumns,
	toNotificationPreferences,
} from '../schemas/notificationSchemas'
import type { NotificationPreferenceChange, NotificationPreferences } from '../types'

/** The caller's choices (RLS: own row only); the defaults until the first change. */
export async function getNotificationPreferences(
	signal: AbortSignal,
): Promise<NotificationPreferences> {
	const row = unwrap(
		await supabase
			.from('notification_preferences')
			.select(NOTIFICATION_PREFERENCE_COLUMNS)
			.abortSignal(signal)
			.maybeSingle(),
	)
	return toNotificationPreferences(row)
}

/**
 * Writes one choice and returns every stored choice. The first change creates the row; the owner
 * comes from the column default, so it is never sent.
 */
export async function setNotificationPreference({
	topic,
	enabled,
}: NotificationPreferenceChange): Promise<NotificationPreferences> {
	const row = unwrap(
		await supabase
			.from('notification_preferences')
			.upsert({ [notificationTopicColumns[topic]]: enabled }, { onConflict: 'user_id' })
			.select(NOTIFICATION_PREFERENCE_COLUMNS)
			.single(),
	)
	return toNotificationPreferences(row)
}
