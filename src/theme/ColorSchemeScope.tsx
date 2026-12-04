import { createContext, type ReactNode } from 'react'

import type { ColorScheme } from './tokens'

export const ColorSchemeOverride = createContext<ColorScheme | null>(null)

export interface ColorSchemeScopeProps {
	scheme: ColorScheme
	children: ReactNode
}

/** Themes its children in one scheme whatever the system's, like content over black media. */
export function ColorSchemeScope({ scheme, children }: ColorSchemeScopeProps) {
	return <ColorSchemeOverride value={scheme}>{children}</ColorSchemeOverride>
}
