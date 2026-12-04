import { renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { ColorSchemeScope, colors, useTheme, type ColorScheme } from '@/theme'

function inScheme(scheme: ColorScheme) {
	return function SchemeWrapper({ children }: { children: ReactNode }) {
		return <ColorSchemeScope scheme={scheme}>{children}</ColorSchemeScope>
	}
}

describe('ColorSchemeScope', () => {
	it('follows the system scheme outside a scope', async () => {
		const { result } = await renderHook(() => useTheme())
		expect(result.current).toEqual({ scheme: 'light', colors: colors.light })
	})

	it('themes its children in its own scheme, whatever the system uses', async () => {
		const { result } = await renderHook(() => useTheme(), { wrapper: inScheme('dark') })
		expect(result.current).toEqual({ scheme: 'dark', colors: colors.dark })
	})

	it('lets the nearest scope win', async () => {
		const Dark = inScheme('dark')
		const Light = inScheme('light')
		const { result } = await renderHook(() => useTheme(), {
			wrapper: function Nested({ children }) {
				return (
					<Dark>
						<Light>{children}</Light>
					</Dark>
				)
			},
		})
		expect(result.current.scheme).toBe('light')
	})
})
