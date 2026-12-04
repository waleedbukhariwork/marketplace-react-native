import { Stack, router } from 'expo-router'
import { useWatch } from 'react-hook-form'
import { StyleSheet } from 'react-native'

import { FormTextField } from '@/components/form'
import { AppText, Button, Column, InlineMessage, Notice, Screen } from '@/components/ui'
import { routes } from '@/config/routes'
import { useDeleteAccount } from '@/features/auth/hooks/useAuthMutations'
import { deleteAccountFormSchema, isDeleteConfirmation } from '@/features/auth/schemas/authSchemas'
import { copy, formatMessage } from '@/i18n'
import { getErrorMessage, toAppError } from '@/lib/errors'
import { useZodForm } from '@/lib/forms/useZodForm'
import { useSingleFlight } from '@/lib/query/useSingleFlight'
import { spacing } from '@/theme'

const t = copy.deleteAccount

const OPEN_ORDERS_CODE = 'EL013'

export function DeleteAccountScreen() {
	const remove = useDeleteAccount()
	const runOnce = useSingleFlight()
	const { control, submit } = useZodForm(deleteAccountFormSchema, {
		defaultValues: { confirmation: '' },
	})
	const confirmation = useWatch({ control, name: 'confirmation' })
	const hasOpenOrders = remove.error ? toAppError(remove.error).code === OPEN_ORDERS_CODE : false

	// Success signs this device out; the route guards then close this screen.
	const onDelete = submit(() => runOnce(() => remove.mutateAsync()))

	return (
		<Screen scroll edges={['bottom', 'left', 'right']}>
			<Stack.Screen options={{ title: t.title }} />
			<Column gap='xl' style={styles.content}>
				<Notice>
					<AppText variant='bodyStrong'>{t.warning}</AppText>
				</Notice>
				<Column gap='sm'>
					<AppText variant='headline' accessibilityRole='header'>
						{t.deletedTitle}
					</AppText>
					<AppText variant='callout' color='textSecondary'>
						{t.deleted}
					</AppText>
				</Column>
				<Column gap='sm'>
					<AppText variant='headline' accessibilityRole='header'>
						{t.keptTitle}
					</AppText>
					<AppText variant='callout' color='textSecondary'>
						{t.kept}
					</AppText>
				</Column>
				<Column gap='lg'>
					<InlineMessage message={getErrorMessage(remove.error)} />
					{hasOpenOrders ? (
						<Button
							label={t.viewOrders}
							variant='secondary'
							onPress={() => router.push(routes.shopOrders)}
						/>
					) : null}
					<FormTextField
						control={control}
						name='confirmation'
						label={formatMessage(t.confirmLabel, { word: t.confirmWord })}
						autoCapitalize='characters'
						autoCorrect={false}
						autoComplete='off'
						returnKeyType='done'
						onSubmitEditing={onDelete}
						editable={!remove.isPending}
					/>
					<Button
						label={t.submit}
						variant='danger'
						loading={remove.isPending}
						disabled={!isDeleteConfirmation(confirmation)}
						onPress={onDelete}
					/>
				</Column>
			</Column>
		</Screen>
	)
}

const styles = StyleSheet.create({
	content: { paddingTop: spacing.lg },
})
