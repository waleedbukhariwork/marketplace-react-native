import { renderHook } from '@testing-library/react-native'
import type { ReactNode } from 'react'

import { ColorSchemeScope, colors, type ColorScheme } from '@/theme'

import { useMediaScreenOptions } from '../useStackScreenOptions'

function inScheme(scheme: ColorScheme) {
	return function SchemeWrapper({ children }: { children: ReactNode }) {
		return <ColorSchemeScope scheme={scheme}>{children}</ColorSchemeScope>
	}
}

describe('useMediaScreenOptions', () => {
	it.each<ColorScheme>(['light', 'dark'])(
		'gives a black header with light items in the %s scheme',
		async (scheme) => {
			const { result } = await renderHook(() => useMediaScreenOptions(), {
				wrapper: inScheme(scheme),
			})
			expect(result.current).toEqual({
				headerStyle: { backgroundColor: colors[scheme].media },
				headerTintColor: colors[scheme].onMedia,
				headerUserInterfaceStyle: 'dark',
				contentStyle: { backgroundColor: colors[scheme].media },
			})
		},
	)

	it('uses the same black and white in both schemes', () => {
		expect(colors.dark.media).toBe(colors.light.media)
		expect(colors.dark.onMedia).toBe(colors.light.onMedia)
	})
})
