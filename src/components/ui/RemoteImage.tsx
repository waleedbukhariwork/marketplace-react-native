import { Image } from 'expo-image'
import { SymbolView } from 'expo-symbols'
import { useState } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { layout, motion, radius, useThemedStyles, type Theme } from '@/theme'

import { Shimmer } from './Shimmer'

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

/** Shimmers until the image is shown, then fades it in; a failed image shows a photo icon. */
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
	// Keyed by the image, so a recycled cell showing another image shimmers again.
	const imageKey = sources?.map((source) => source.uri).join(' ') ?? ''
	const [settled, setSettled] = useState<{ key: string; failed: boolean } | null>(null)
	const done = settled?.key === imageKey ? settled : null

	const frame = [
		styles.frame,
		{ aspectRatio },
		placeholderColor ? { backgroundColor: placeholderColor } : null,
		style,
	]

	if (!sources || sources.length === 0 || done?.failed) {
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
			{done ? null : <Shimmer />}
			<Image
				source={sources.map((source) => ({ ...source }))}
				style={StyleSheet.absoluteFill}
				contentFit='contain'
				cachePolicy='memory-disk'
				transition={motion.imageFadeMs}
				recyclingKey={recyclingKey}
				onDisplay={() => setSettled({ key: imageKey, failed: false })}
				onError={() => setSettled({ key: imageKey, failed: true })}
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
			backgroundColor: colors.skeleton,
		},
		missing: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
		missingIcon: { color: colors.textTertiary },
	})
