import { StyleSheet, View } from 'react-native'

import { layout, spacing, typography } from '@/theme'

import { Skeleton } from './Skeleton'

export interface FormSkeletonProps {
	fields: number
}

/** Placeholder labelled fields, shaped like the form that loads (profile, address). */
export function FormSkeleton({ fields }: FormSkeletonProps) {
	return (
		<View style={styles.form}>
			{Array.from({ length: fields }, (_, index) => (
				<View key={index} style={styles.field}>
					<Skeleton height={typography.label.lineHeight} width='35%' />
					<Skeleton height={layout.controlHeight} radius='md' />
				</View>
			))}
		</View>
	)
}

const styles = StyleSheet.create({
	form: { gap: spacing.lg, padding: layout.screenPaddingHorizontal },
	field: { gap: spacing.xs },
})
