import { renderHook } from '@testing-library/react-native'

import { colors } from '@/theme'

import { useStackScreenOptions } from '../useStackScreenOptions'

describe('useStackScreenOptions', () => {
	it('uses an opaque header so content never renders underneath it (iOS 26 defaults to transparent)', async () => {
		const { result } = await renderHook(() => useStackScreenOptions())
		expect(result.current.headerTransparent).toBe(false)
		expect(result.current.headerStyle).toEqual({ backgroundColor: colors.light.background })
	})
})
