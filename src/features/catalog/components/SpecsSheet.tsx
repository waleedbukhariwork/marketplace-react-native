import { ScrollView, StyleSheet, View } from 'react-native'

import { SheetModal } from '@/components/shared/SheetModal'
import { AppText } from '@/components/ui'
import { copy } from '@/i18n'
import { layout, spacing } from '@/theme'

import { specGroupTitle } from './productLabels'
import { SpecTable } from './SpecTable'
import type { SpecGroup } from '../types'

const t = copy.catalog.product.specs

export interface SpecsSheetProps {
	groups: readonly SpecGroup[]
	onClose: () => void
}

export function SpecsSheet({ groups, onClose }: SpecsSheetProps) {
	return (
		<SheetModal title={t.sheetTitle} onClose={onClose}>
			<ScrollView contentContainerStyle={styles.content}>
				{groups.map((group) => (
					<View key={group.key} style={styles.group}>
						<AppText variant='label' accessibilityRole='header'>
							{specGroupTitle(group.key)}
						</AppText>
						<SpecTable specs={group.specs} />
					</View>
				))}
			</ScrollView>
		</SheetModal>
	)
}

const styles = StyleSheet.create({
	content: {
		gap: spacing.xl,
		paddingHorizontal: layout.screenPaddingHorizontal,
		paddingVertical: spacing.xl,
	},
	group: { gap: spacing.xs },
})
