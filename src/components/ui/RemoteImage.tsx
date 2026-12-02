import { Image } from 'expo-image'
import { SymbolView } from 'expo-symbols'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { layout, radius, useThemedStyles, type Theme } from '@/theme'

export interface RemoteImageSource {
	uri: string
	width: number
	height: number
}

export interface RemoteImageProps {
	/** Several widths of the same image; the best fit for the rendered size and density is used. */
	sources: readonly RemoteImageSource[] | null
	/** Announced to screen readers; omit for decorative images. */
	alt?: string
	/** Painted until the image arrives (or if it never does). */
	placeholderColor?: string | null
	aspectRatio?: number
	/** Set inside recycling lists so a reused cell never flashes the previous image. */
	recyclingKey?: string
	style?: StyleProp<ViewStyle>
	testID?: string
}

export function RemoteImage({
	sources,
	alt,
	placeholderColor,
	aspectRatio = 1,
	recyclingKey,
	style,
	testID,
}: RemoteImageProps) {
	const styles = useThemedStyles(createStyles)
	const frame = [
		styles.frame,
		{ aspectRatio },
		placeholderColor ? { backgroundColor: placeholderColor } : null,
		style,
	]

	if (!sources || sources.length === 0) {
		return (
			<View
				style={[frame, styles.missing]}
				accessible={Boolean(alt)}
				accessibilityRole={alt ? 'image' : undefined}
				accessibilityLabel={alt}
				testID={testID}
			>
				<SymbolView
					name={{ ios: 'photo', android: 'image', web: 'image' }}
					size={layout.iconSize.lg}
					tintColor={styles.missingIcon.color}
				/>
			</View>
		)
	}

	return (
		<View style={frame} testID={testID}>
			<Image
				source={sources.map((source) => ({ ...source }))}
				style={StyleSheet.absoluteFill}
				contentFit='contain'
				cachePolicy='memory-disk'
				recyclingKey={recyclingKey}
				accessible={Boolean(alt)}
				accessibilityLabel={alt}
				accessibilityRole={alt ? 'image' : undefined}
			/>
		</View>
	)
}

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		frame: {
			width: '100%',
			overflow: 'hidden',
			borderRadius: radius.md,
			backgroundColor: colors.surface,
		},
		missing: { alignItems: 'center', justifyContent: 'center' },
		missingIcon: { color: colors.textTertiary },
	})
