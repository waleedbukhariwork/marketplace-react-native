import { Stack, router } from 'expo-router'
import { Alert, StyleSheet, View } from 'react-native'

import { QueryStateView } from '@/components/shared/QueryStateView'
import {
	AppText,
	Button,
	Column,
	EmptyState,
	InlineMessage,
	Screen,
	Skeleton,
} from '@/components/ui'
import { appConfig } from '@/config/app'
import { hrefs, routes } from '@/config/routes'
import { copy, formatMessage } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useSingleFlight } from '@/lib/query/useSingleFlight'
import { layout, radius, spacing, useThemedStyles, type Theme } from '@/theme'

import { addressLine } from '../components/addressLabels'
import { AddressSummary } from '../components/AddressSummary'
import { useAddresses, useDeleteAddress, useMakeDefaultAddress } from '../hooks/useAddresses'
import type { Address } from '../types'

const t = copy.addresses
const SKELETON_CARDS = 2

/** Account-only (guarded in the shop layout); the data is RLS-limited to the caller's rows. */
export function AddressesScreen() {
	const styles = useThemedStyles(createStyles)
	const addresses = useAddresses()
	const makeDefault = useMakeDefaultAddress()
	const remove = useDeleteAddress()
	const runOnce = useSingleFlight()
	const busy = makeDefault.isPending || remove.isPending
	const list = addresses.data
	const atLimit = (list?.length ?? 0) >= appConfig.addresses.maxPerBuyer

	const confirmDelete = (address: Address) =>
		Alert.alert(
			t.deleteConfirm.title,
			formatMessage(t.deleteConfirm.message, { address: addressLine(address) }),
			[
				{ text: t.deleteConfirm.cancel, style: 'cancel' },
				{
					text: t.deleteConfirm.confirm,
					style: 'destructive',
					onPress: () => runOnce(() => remove.mutateAsync(address.id)),
				},
			],
		)

	const footer =
		list && list.length > 0 ? (
			<Column gap='xs'>
				{atLimit ? (
					<AppText variant='caption' color='textSecondary'>
						{formatMessage(t.limitReached, { max: appConfig.addresses.maxPerBuyer })}
					</AppText>
				) : null}
				<Button
					label={t.addNew}
					variant='secondary'
					disabled={atLimit}
					onPress={() => router.push(routes.shopNewAddress)}
				/>
			</Column>
		) : undefined

	return (
		<Screen scroll edges={['bottom', 'left', 'right']} footer={footer}>
			<Stack.Screen options={{ title: t.title }} />
			<QueryStateView
				query={addresses}
				errorTitle={t.loadFailedTitle}
				skeleton={
					<View style={styles.list}>
						{Array.from({ length: SKELETON_CARDS }, (_, index) => (
							<Skeleton key={index} height={layout.railTileWidth / 2} radius='md' />
						))}
					</View>
				}
			>
				{(loaded) =>
					loaded.length === 0 ? (
						<EmptyState
							icon={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }}
							title={t.emptyTitle}
							description={t.emptyDescription}
							action={<Button label={t.add} onPress={() => router.push(routes.shopNewAddress)} />}
						/>
					) : (
						<View style={styles.list}>
							<InlineMessage message={getErrorMessage(makeDefault.error ?? remove.error)} />
							{loaded.map((address) => (
								<View key={address.id} style={styles.card}>
									<AddressSummary address={address} isDefault={address.isDefault} />
									<View style={styles.actions}>
										<Button
											label={t.edit}
											accessibilityLabel={formatMessage(t.editLabel, {
												name: address.recipientName,
											})}
											variant='ghost'
											fullWidth={false}
											disabled={busy}
											onPress={() => router.push(hrefs.editAddress(address.id))}
										/>
										{address.isDefault || address.city === null ? null : (
											<Button
												label={t.makeDefault}
												accessibilityLabel={formatMessage(t.makeDefaultLabel, {
													name: address.recipientName,
												})}
												variant='ghost'
												fullWidth={false}
												disabled={busy}
												onPress={() => runOnce(() => makeDefault.mutateAsync(address.id))}
											/>
										)}
										<Button
											label={t.delete}
											accessibilityLabel={formatMessage(t.deleteLabel, {
												name: address.recipientName,
											})}
											variant='ghost'
											fullWidth={false}
											disabled={busy}
											onPress={() => confirmDelete(address)}
										/>
									</View>
								</View>
							))}
						</View>
					)
				}
			</QueryStateView>
		</Screen>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		list: { gap: spacing.md, paddingTop: spacing.lg },
		card: {
			gap: spacing.sm,
			padding: spacing.lg,
			borderRadius: radius.md,
			borderWidth: StyleSheet.hairlineWidth,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
	})
