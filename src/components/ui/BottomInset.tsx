import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { SafeAreaView } from 'react-native-screens/experimental'

// Native tabs inset only a screen's first scroll view (iOS); these insets include the tab bar.
const BOTTOM = { bottom: true } as const

/** Keeps pinned bottom content clear of the tab bar and home indicator; the insets are margin. */
export function BottomInset({ children }: { children: ReactNode }) {
	return (
		<SafeAreaView edges={BOTTOM} style={styles.inset}>
			{children}
		</SafeAreaView>
	)
}

const styles = StyleSheet.create({ inset: { flex: 0 } })
