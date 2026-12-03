import { router } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { Pressable, StyleSheet, View } from 'react-native'

import { AppText } from '@/components/ui'
import { hrefs } from '@/config/routes'
import { layout, motion, radius, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { categoryIcon } from './categoryIcons'
import type { Category } from '../types'

export interface CategoryTileProps {
	category: Pick<Category, 'slug' | 'name' | 'iconKey'>
	/** `round` for the home rail, `card` for the categories grid. */
	shape: 'round' | 'card'
}

/** Opens the category's listing. */
export function CategoryTile({ category, shape }: CategoryTileProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	return (
		<Pressable
			accessibilityRole='link'
			accessibilityLabel={category.name}
			onPress={() => router.push(hrefs.category(category.slug))}
			style={({ pressed }) => [
				shape === 'round' ? styles.round : styles.card,
				pressed && styles.pressed,
			]}
		>
			<View style={[styles.icon, shape === 'round' ? styles.roundIcon : styles.cardIcon]}>
				<SymbolView
					name={categoryIcon(category.iconKey)}
					size={layout.iconSize.lg}
					tintColor={colors.primary}
				/>
			</View>
			<AppText variant='captionStrong' align='center' numberOfLines={2}>
				{category.name}
			</AppText>
		</Pressable>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		round: {
			width: layout.controlHeight + spacing.xl,
			minHeight: layout.minTouchTarget,
			alignItems: 'center',
			gap: spacing.xs,
		},
		card: { width: '47%', alignItems: 'center', gap: spacing.sm },
		icon: {
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: colors.primarySubtle,
		},
		roundIcon: {
			width: layout.controlHeight + spacing.md,
			height: layout.controlHeight + spacing.md,
			borderRadius: radius.pill,
		},
		cardIcon: { width: '100%', aspectRatio: 1.4, borderRadius: radius.md },
		pressed: { opacity: motion.pressedOpacity },
	})
