import { Stack, router, useLocalSearchParams } from 'expo-router'
import { SymbolView } from 'expo-symbols'
import { Controller } from 'react-hook-form'
import { Pressable, StyleSheet, View } from 'react-native'
import { z } from 'zod'

import { FormTextField } from '@/components/form'
import { QueryStateView } from '@/components/shared/QueryStateView'
import {
	AppText,
	Button,
	Chip,
	Column,
	EmptyState,
	InlineMessage,
	FormSkeleton,
	Screen,
} from '@/components/ui'
import { copy } from '@/i18n'
import { getErrorMessage } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'
import { useSingleFlight } from '@/lib/query/useSingleFlight'
import { layout, motion, radius, spacing, useTheme, useThemedStyles, type Theme } from '@/theme'

import { CityField } from '../components/CityField'
import { useAddresses, useSaveAddress } from '../hooks/useAddresses'
import {
	addressFormSchema,
	addressFormValues,
	addressLabels,
	addressPurposeSchema,
	emptyAddressForm,
	POSTAL_CODE_LENGTH,
	RECIPIENT_NAME_MAX_LENGTH,
	type AddressFormValues,
} from '../schemas/addressSchemas'
import type { AddressPurpose } from '../types'

// Shaped like the address form while it loads.
const ADDRESS_FIELDS = 7
const t = copy.addresses.form

export function NewAddressScreen() {
	const params = useLocalSearchParams<{ purpose?: string }>()
	const purpose = addressPurposeSchema.safeParse(params.purpose).data
	const addresses = useAddresses()
	// The first address is the default whatever is chosen (database); show it checked. Waiting
	// for the list keeps the form from remounting (and losing input) when it arrives.
	const isFirst = addresses.data?.length === 0
	return (
		<>
			<Stack.Screen options={{ title: t.newTitle }} />
			{addresses.isPending && addresses.fetchStatus === 'fetching' ? (
				<FormSkeleton fields={ADDRESS_FIELDS} />
			) : (
				<AddressForm
					purpose={purpose}
					defaultValues={{ ...emptyAddressForm, isDefault: isFirst }}
				/>
			)}
		</>
	)
}

export function EditAddressScreen() {
	const params = useLocalSearchParams<{ id?: string }>()
	const id = z.uuid().safeParse(params.id).data ?? null
	const addresses = useAddresses()

	return (
		<>
			<Stack.Screen options={{ title: t.editTitle }} />
			{id === null ? (
				<AddressNotFound />
			) : (
				<QueryStateView
					query={addresses}
					errorTitle={copy.addresses.loadFailedTitle}
					showRefreshError={false}
					skeleton={<FormSkeleton fields={ADDRESS_FIELDS} />}
				>
					{(list) => {
						const address = list.find((candidate) => candidate.id === id)
						return address ? (
							<AddressForm id={address.id} defaultValues={addressFormValues(address)} />
						) : (
							<AddressNotFound />
						)
					}}
				</QueryStateView>
			)}
		</>
	)
}

function AddressNotFound() {
	return (
		<EmptyState
			icon={{ ios: 'mappin.slash', android: 'location_off', web: 'location_off' }}
			title={t.notFoundTitle}
			description={t.notFoundDescription}
		/>
	)
}

interface AddressFormProps {
	/** Omitted for a new address. */
	id?: string
	purpose?: AddressPurpose
	defaultValues: AddressFormValues
}

function AddressForm({ id, purpose, defaultValues }: AddressFormProps) {
	const save = useSaveAddress()
	const runOnce = useSingleFlight()
	const { control, submit } = useZodForm(addressFormSchema, { defaultValues })

	const onSave = submit((input) =>
		runOnce(async () => {
			await save.mutateAsync({ id, input, purpose })
			router.back()
		}),
	)

	return (
		<Screen
			scroll
			edges={['bottom', 'left', 'right']}
			footer={<Button label={t.save} loading={save.isPending} onPress={onSave} />}
		>
			<Column gap='lg' style={styles.form}>
				<InlineMessage message={getErrorMessage(save.error)} />
				<FormTextField
					control={control}
					name='recipientName'
					label={t.recipientName}
					autoComplete='name'
					textContentType='name'
					autoCapitalize='words'
					maxLength={RECIPIENT_NAME_MAX_LENGTH}
				/>
				<FormTextField
					control={control}
					name='phone'
					label={t.phone}
					hint={t.phoneHint}
					placeholder={t.phonePlaceholder}
					keyboardType='phone-pad'
					autoComplete='tel'
					textContentType='telephoneNumber'
				/>
				<Controller
					control={control}
					name='cityId'
					render={({ field, fieldState }) => (
						<CityField
							value={field.value}
							onChange={field.onChange}
							onBlur={field.onBlur}
							error={fieldState.error?.message}
						/>
					)}
				/>
				<FormTextField
					control={control}
					name='area'
					label={t.area}
					placeholder={t.areaPlaceholder}
					autoCapitalize='words'
				/>
				<FormTextField
					control={control}
					name='street'
					label={t.street}
					placeholder={t.streetPlaceholder}
					autoComplete='street-address'
					textContentType='streetAddressLine1'
				/>
				<FormTextField
					control={control}
					name='landmark'
					label={t.landmark}
					placeholder={t.landmarkPlaceholder}
				/>
				<FormTextField
					control={control}
					name='postalCode'
					label={t.postalCode}
					keyboardType='number-pad'
					autoComplete='postal-code'
					textContentType='postalCode'
					maxLength={POSTAL_CODE_LENGTH}
				/>
				<Controller
					control={control}
					name='label'
					render={({ field }) => (
						<Column gap='xs'>
							<AppText variant='label' accessibilityRole='header'>
								{t.label}
							</AppText>
							<View style={styles.chips} accessibilityRole='radiogroup'>
								{addressLabels.map((label) => (
									<Chip
										key={label}
										label={copy.addresses.labels[label]}
										selection='single'
										selected={field.value === label}
										onPress={() => field.onChange(label)}
									/>
								))}
							</View>
						</Column>
					)}
				/>
				<Controller
					control={control}
					name='isDefault'
					render={({ field }) => (
						<DefaultToggle
							value={field.value}
							// The current default stays the default until another one is chosen.
							locked={defaultValues.isDefault}
							onChange={field.onChange}
						/>
					)}
				/>
			</Column>
		</Screen>
	)
}

function DefaultToggle({
	value,
	locked,
	onChange,
}: {
	value: boolean
	locked: boolean
	onChange: (next: boolean) => void
}) {
	const styles = useThemedStyles(createToggleStyles)
	const { colors } = useTheme()
	return (
		<Pressable
			accessibilityRole='checkbox'
			accessibilityState={{ checked: value, disabled: locked }}
			disabled={locked}
			onPress={() => onChange(!value)}
			style={({ pressed }) => [styles.row, pressed && styles.pressed]}
		>
			<View style={[styles.box, value && styles.boxOn]}>
				{value ? (
					<SymbolView
						name={{ ios: 'checkmark', android: 'check', web: 'check' }}
						size={layout.iconSize.sm}
						tintColor={colors.onPrimary}
					/>
				) : null}
			</View>
			<AppText variant='body' style={styles.label}>
				{t.makeDefault}
			</AppText>
		</Pressable>
	)
}

const styles = StyleSheet.create({
	form: { paddingTop: spacing.lg },
	chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
})

const createToggleStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		row: {
			minHeight: layout.minTouchTarget,
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.md,
		},
		box: {
			width: layout.iconSize.md,
			height: layout.iconSize.md,
			borderRadius: radius.sm,
			borderWidth: 1,
			borderColor: colors.borderStrong,
			alignItems: 'center',
			justifyContent: 'center',
		},
		boxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
		label: { flex: 1 },
		pressed: { opacity: motion.pressedOpacity },
	})
