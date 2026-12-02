import { router } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { Fragment } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { hrefs } from '@/config/routes'
import { flipInRtl, layout, motion, spacing, useTheme } from '@/theme'

import type { CategoryRef } from '../types'

/** "Mobiles › Smartphones": each step opens its category listing. */
export function CategoryTrail({ path }: { path: readonly CategoryRef[] }) {
	const { colors } = useTheme()
	if (path.length === 0) return null
	return (
		<View style={styles.trail}>
			{path.map((category, index) => (
				<Fragment key={category.id}>
					{index > 0 ? (
						<SymbolView
							name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
							size={layout.iconSize.sm}
							tintColor={colors.textTertiary}
							style={flipInRtl}
						/>
					) : null}
					<Pressable
						accessibilityRole='link'
						accessibilityLabel={category.name}
						onPress={() => router.push(hrefs.category(category.slug))}
						style={({ pressed }) => [styles.link, pressed && styles.pressed]}
					>
						<AppText variant='captionStrong' color='primary'>
							{category.name}
						</AppText>
					</Pressable>
				</Fragment>
			))}
		</View>
	)
}

const styles = StyleSheet.create({
	trail: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
	link: {
		minWidth: layout.minTouchTarget,
		minHeight: layout.minTouchTarget,
		justifyContent: 'center',
	},
	pressed: { opacity: motion.pressedOpacity },
})
