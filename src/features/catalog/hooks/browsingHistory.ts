import { clearRecentlyViewed } from './recentlyViewed'
import { clearRecentSearches } from './recentSearches'

/**
 * Forgets what was searched for and viewed on this device, so the next person to use a shared
 * phone does not see it. The delivery city stays: it is a location preference, not a history.
 */
export function clearBrowsingHistory(): void {
	clearRecentSearches()
	clearRecentlyViewed()
}
