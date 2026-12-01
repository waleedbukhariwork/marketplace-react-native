import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'

import { AppText, Column, Screen } from '@/components/ui'
import { spacing } from '@/theme'

export interface AuthFormScreenProps {
	title: string
	subtitle?: string
	children: ReactNode
}

export function AuthFormScreen({ title, subtitle, children }: AuthFormScreenProps) {
	return (
		<Screen scroll edges={['bottom', 'left', 'right']}>
			<Column gap='sm' style={styles.header}>
				<AppText variant='title' accessibilityRole='header'>
					{title}
				</AppText>
				{subtitle ? (
					<AppText variant='body' color='textSecondary'>
						{subtitle}
					</AppText>
				) : null}
			</Column>
			<Column>{children}</Column>
		</Screen>
	)
}

const styles = StyleSheet.create({
	header: { marginBottom: spacing.xl },
})
