import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'

import { AppText, BrandMark, Column, Screen } from '@/components/ui'
import { spacing } from '@/theme'

export interface AuthFormScreenProps {
	title: string
	subtitle?: string
	children: ReactNode
}

export function AuthFormScreen({ title, subtitle, children }: AuthFormScreenProps) {
	return (
		<Screen scroll centerContent edges={['bottom', 'left', 'right']}>
			<Column gap='sm' style={styles.header}>
				<BrandMark size={48} decorative style={styles.mark} />
				<AppText variant='title' align='center' accessibilityRole='header'>
					{title}
				</AppText>
				{subtitle ? (
					<AppText variant='body' color='textSecondary' align='center'>
						{subtitle}
					</AppText>
				) : null}
			</Column>
			<Column>{children}</Column>
		</Screen>
	)
}

const styles = StyleSheet.create({
	header: { alignItems: 'center', marginBottom: spacing.xl },
	mark: { marginBottom: spacing.md },
})
