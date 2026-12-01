import { StyleSheet } from 'react-native'

import { AppText, Column } from '@/components/ui'
import { spacing } from '@/theme'

export interface ScreenHeaderProps {
	title: string
	eyebrow?: string
}

export function ScreenHeader({ title, eyebrow }: ScreenHeaderProps) {
	return (
		<Column gap='xs' style={styles.container}>
			{eyebrow ? (
				<AppText variant='caption' color='textSecondary'>
					{eyebrow.toUpperCase()}
				</AppText>
			) : null}
			<AppText variant='title' accessibilityRole='header'>
				{title}
			</AppText>
		</Column>
	)
}

const styles = StyleSheet.create({
	container: { marginBottom: spacing.lg },
})
