import { I18nManager, type ViewStyle } from 'react-native'

/**
 * Mirrors an icon that points along the reading direction (chevrons, arrows) in right-to-left
 * layouts. Read once: changing the layout direction requires an app restart.
 */
export const flipInRtl: ViewStyle = { transform: [{ scaleX: I18nManager.isRTL ? -1 : 1 }] }
