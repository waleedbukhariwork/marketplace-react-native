import { Platform } from 'react-native'

const palette = {
	ink950: '#0B0D12',
	ink900: '#14171F',
	ink800: '#1E222C',
	ink700: '#2A2F3B',
	ink500: '#5B6170',
	ink400: '#8A90A0',
	ink200: '#D5D8DF',
	ink100: '#E6E8EC',
	ink50: '#F4F5F7',
	white: '#FFFFFF',
	black: '#000000',
	blue700: '#1D4ED8',
	blue600: '#2563EB',
	blue300: '#93AFFF',
	blue200: '#BFD0FF',
	blue50: '#EEF3FF',
	blue950: '#111B3D',
	red700: '#B42318',
	red300: '#FF9C94',
	red50: '#FEF1F0',
	red950: '#3A1210',
	green700: '#16794C',
	green300: '#7CDCA9',
	green50: '#ECFAF2',
	green950: '#0E2E1F',
	amber700: '#B54708',
	amber300: '#FDB022',
	amber50: '#FFF6E5',
	amber950: '#33260A',
} as const

export type ColorScheme = 'light' | 'dark'

export interface ThemeColors {
	background: string
	surface: string
	surfaceElevated: string
	border: string
	borderStrong: string
	/** Loading placeholders, and the CSS gradient that sweeps across them. */
	skeleton: string
	shimmer: string
	textPrimary: string
	textSecondary: string
	textTertiary: string
	textInverse: string
	primary: string
	primaryPressed: string
	onPrimary: string
	primarySubtle: string
	danger: string
	dangerSubtle: string
	success: string
	successSubtle: string
	warning: string
	warningSubtle: string
	focus: string
	/** Behind full-screen photos, and the header and text over them: the same in both schemes. */
	media: string
	onMedia: string
}

// Text/background pairs meet WCAG AA (>= 4.5:1).
export const colors: Record<ColorScheme, ThemeColors> = {
	light: {
		background: palette.white,
		surface: palette.ink50,
		surfaceElevated: palette.white,
		border: palette.ink100,
		borderStrong: palette.ink200,
		skeleton: palette.ink100,
		shimmer:
			'linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.65) 50%, rgba(255, 255, 255, 0) 100%)',
		textPrimary: palette.ink950,
		textSecondary: palette.ink500,
		textTertiary: palette.ink400,
		textInverse: palette.white,
		primary: palette.blue700,
		primaryPressed: palette.blue600,
		onPrimary: palette.white,
		primarySubtle: palette.blue50,
		danger: palette.red700,
		dangerSubtle: palette.red50,
		success: palette.green700,
		successSubtle: palette.green50,
		warning: palette.amber700,
		warningSubtle: palette.amber50,
		focus: palette.blue700,
		media: palette.black,
		onMedia: palette.white,
	},
	dark: {
		background: palette.ink950,
		surface: palette.ink900,
		surfaceElevated: palette.ink800,
		border: palette.ink800,
		borderStrong: palette.ink700,
		skeleton: palette.ink800,
		shimmer:
			'linear-gradient(90deg, rgba(255, 255, 255, 0) 0%, rgba(255, 255, 255, 0.08) 50%, rgba(255, 255, 255, 0) 100%)',
		textPrimary: palette.ink50,
		textSecondary: palette.ink400,
		textTertiary: palette.ink500,
		textInverse: palette.ink950,
		primary: palette.blue300,
		primaryPressed: palette.blue200,
		onPrimary: palette.ink950,
		primarySubtle: palette.blue950,
		danger: palette.red300,
		dangerSubtle: palette.red950,
		success: palette.green300,
		successSubtle: palette.green950,
		warning: palette.amber300,
		warningSubtle: palette.amber950,
		focus: palette.blue300,
		media: palette.black,
		onMedia: palette.white,
	},
}

export const spacing = {
	xxs: 2,
	xs: 4,
	sm: 8,
	md: 12,
	lg: 16,
	xl: 24,
	xxl: 32,
	xxxl: 48,
} as const

export const radius = {
	sm: 8,
	md: 12,
	lg: 16,
	xl: 24,
	pill: 999,
} as const

// System font (SF Pro / Roboto): native legibility, Dynamic Type, no font loading.
export const typography = {
	display: { fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6 },
	title: { fontSize: 24, lineHeight: 30, fontWeight: '700', letterSpacing: -0.3 },
	headline: { fontSize: 18, lineHeight: 24, fontWeight: '600', letterSpacing: -0.1 },
	body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
	bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
	callout: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
	label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
	caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
	captionStrong: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
} as const

export type TypographyVariant = keyof typeof typography

// No lineHeight: on iOS it pushes a single-line field's glyphs down and clips their descenders.
export const inputTypography = {
	fontSize: typography.body.fontSize,
	fontWeight: typography.body.fontWeight,
} as const

export const layout = {
	// Larger of iOS (44pt) and Material (48dp) minimum touch targets.
	minTouchTarget: 48,
	controlHeight: 52,
	// Visual height; hit slop extends chips to minTouchTarget.
	chipHeight: 36,
	counterBadgeSize: 18,
	// About two and a half tiles on a phone, so a horizontal rail reads as scrollable.
	railTileWidth: 148,
	// A list row's thumbnail (cart lines), and the height of a row's loading placeholder.
	rowThumbSize: 74,
	avatarSize: 56,
	screenPaddingHorizontal: spacing.xl,
	maxContentWidth: 480,
	iconSize: { sm: 18, md: 22, lg: 28, xl: 40 },
} as const

export const shadows = {
	none: undefined,
	sm: '0px 1px 2px rgba(11, 13, 18, 0.06)',
	md: '0px 4px 16px rgba(11, 13, 18, 0.08)',
} as const

export const motion = {
	pressedOpacity: Platform.select({ ios: 0.7, default: 0.85 }),
	disabledOpacity: 0.5,
	shimmerMs: 1400,
	imageFadeMs: 200,
} as const
