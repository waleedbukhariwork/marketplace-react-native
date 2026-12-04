import type { ReactNode } from 'react'
import { View, type StyleProp, type ViewStyle } from 'react-native'

import { spacing } from '@/theme'

export interface ColumnProps {
	children: ReactNode
	gap?: keyof typeof spacing
	style?: StyleProp<ViewStyle>
}

export function Column({ children, gap = 'lg', style }: ColumnProps) {
	return <View style={[{ gap: spacing[gap] }, style]}>{children}</View>
}
