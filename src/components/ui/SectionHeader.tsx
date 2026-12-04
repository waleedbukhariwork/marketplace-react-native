import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { layout, motion, spacing, typography } from '@/theme'

import { AppText } from './AppText'

// Extends the text-sized action to the minimum target without visible padding that would inset it.
const HIT_SLOP = (layout.minTouchTarget - typography.label.lineHeight) / 2

export interface SectionHeaderProps {
	title: string
	/** A text action at the end of the row, such as "See all"; name it fully when the label is short. */
	action?: { label: string; accessibilityLabel?: string; onPress: () => void }
	style?: StyleProp<ViewStyle>
}

export function SectionHeader({ title, action, style }: SectionHeaderProps) {
	return (
		<View style={[styles.row, style]}>
			<AppText variant='headline' accessibilityRole='header' style={styles.title}>
				{title}
			</AppText>
			{action ? (
				<Pressable
					accessibilityRole='button'
					accessibilityLabel={action.accessibilityLabel ?? action.label}
					hitSlop={HIT_SLOP}
					onPress={action.onPress}
					style={({ pressed }) => pressed && styles.pressed}
				>
					<AppText variant='label' color='primary'>
						{action.label}
					</AppText>
				</Pressable>
			) : null}
		</View>
	)
}

const styles = StyleSheet.create({
	// Stacked above what follows, so the action's hit slop wins where it overlaps the next sibling.
	row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, zIndex: 1 },
	// The heading wraps at large text sizes; the action keeps its full width.
	title: { flex: 1 },
	pressed: { opacity: motion.pressedOpacity },
})
