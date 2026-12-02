import { Modal, ScrollView, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { AppText, IconButton } from '@/components/ui'
import { copy } from '@/i18n'
import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

import { specGroupTitle } from './productLabels'
import { SpecTable } from './SpecTable'
import type { SpecGroup } from '../types'

const t = copy.catalog.product.specs

export interface SpecsSheetProps {
	groups: readonly SpecGroup[]
	onClose: () => void
}

export function SpecsSheet({ groups, onClose }: SpecsSheetProps) {
	const styles = useThemedStyles(createStyles)
	return (
		<Modal visible animationType='slide' presentationStyle='pageSheet' onRequestClose={onClose}>
			<SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
				<View style={styles.header}>
					<AppText variant='headline' accessibilityRole='header' style={styles.headerTitle}>
						{t.sheetTitle}
					</AppText>
					<IconButton
						icon={{ ios: 'xmark', android: 'close', web: 'close' }}
						accessibilityLabel={copy.common.close}
						onPress={onClose}
					/>
				</View>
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
			</SafeAreaView>
		</Modal>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		root: { flex: 1, backgroundColor: colors.background },
		header: {
			flexDirection: 'row',
			alignItems: 'center',
			paddingStart: layout.screenPaddingHorizontal,
			paddingEnd: spacing.sm,
			paddingVertical: spacing.sm,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		headerTitle: { flex: 1 },
		content: {
			gap: spacing.xl,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.xl,
		},
		group: { gap: spacing.xs },
	})
