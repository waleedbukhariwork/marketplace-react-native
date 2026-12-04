import type { ReactNode } from 'react'
import { Modal, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { AppText, IconButton } from '@/components/ui'
import { copy } from '@/i18n'
import { layout, spacing, useThemedStyles, type Theme } from '@/theme'

export interface SheetModalProps {
	title: string
	onClose: () => void
	children: ReactNode
}

/** A page sheet with a title and a close button. Mount only while open, outside any scroll view. */
export function SheetModal({ title, onClose, children }: SheetModalProps) {
	const styles = useThemedStyles(createStyles)
	return (
		<Modal visible animationType='slide' presentationStyle='pageSheet' onRequestClose={onClose}>
			<SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
				<View style={styles.header}>
					<AppText variant='headline' accessibilityRole='header' style={styles.title}>
						{title}
					</AppText>
					<IconButton
						icon={{ ios: 'xmark', android: 'close', web: 'close' }}
						accessibilityLabel={copy.common.close}
						onPress={onClose}
					/>
				</View>
				{children}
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
		title: { flex: 1 },
	})
