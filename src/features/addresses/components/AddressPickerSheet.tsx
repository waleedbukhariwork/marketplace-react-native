import { SymbolView } from 'expo-symbols'
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { AppText, Button, Column, IconButton } from '@/components/ui'
import { appConfig } from '@/config/app'
import { copy, formatMessage } from '@/i18n'
import { layout, motion, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { addressLine } from './addressLabels'
import { AddressSummary } from './AddressSummary'
import type { Address } from '../types'

const t = copy.addresses

export interface AddressPickerSheetProps {
	addresses: readonly Address[]
	selectedId: string | null
	onSelect: (address: Address) => void
	onAddNew: () => void
	onManage: () => void
	onClose: () => void
}

/** Choose where an order goes without leaving checkout. Mount only while open. */
export function AddressPickerSheet({
	addresses,
	selectedId,
	onSelect,
	onAddNew,
	onManage,
	onClose,
}: AddressPickerSheetProps) {
	const styles = useThemedStyles(createStyles)
	const { colors } = useTheme()
	const canAdd = addresses.length < appConfig.addresses.maxPerBuyer

	return (
		<Modal visible animationType='slide' presentationStyle='pageSheet' onRequestClose={onClose}>
			<SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
				<View style={styles.header}>
					<AppText variant='headline' accessibilityRole='header' style={styles.headerTitle}>
						{t.picker.title}
					</AppText>
					<IconButton
						icon={{ ios: 'xmark', android: 'close', web: 'close' }}
						accessibilityLabel={copy.common.close}
						onPress={onClose}
					/>
				</View>
				<FlatList
					data={addresses}
					keyExtractor={(address) => address.id}
					accessibilityRole='radiogroup'
					renderItem={({ item }) => {
						const selected = item.id === selectedId
						return (
							<Pressable
								accessibilityRole='radio'
								accessibilityState={{ checked: selected, disabled: item.city === null }}
								accessibilityLabel={formatMessage(t.picker.option, {
									name: item.recipientName,
									address: addressLine(item),
								})}
								disabled={item.city === null}
								onPress={() => onSelect(item)}
								style={({ pressed }) => [styles.row, pressed && styles.pressed]}
							>
								<AddressSummary address={item} isDefault={item.isDefault} />
								<View style={styles.check}>
									{selected ? (
										<SymbolView
											name={{ ios: 'checkmark', android: 'check', web: 'check' }}
											size={layout.iconSize.md}
											tintColor={colors.primary}
										/>
									) : null}
								</View>
							</Pressable>
						)
					}}
					ListFooterComponent={
						<Column gap='sm' style={styles.footer}>
							{canAdd ? <Button label={t.addNew} variant='secondary' onPress={onAddNew} /> : null}
							<Button label={t.picker.manage} variant='ghost' onPress={onManage} />
						</Column>
					}
				/>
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
		row: {
			minHeight: layout.minTouchTarget,
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.md,
			paddingHorizontal: layout.screenPaddingHorizontal,
			paddingVertical: spacing.md,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
		check: { width: layout.iconSize.md, marginStart: 'auto' },
		footer: { padding: layout.screenPaddingHorizontal },
		pressed: { opacity: motion.pressedOpacity },
	})
