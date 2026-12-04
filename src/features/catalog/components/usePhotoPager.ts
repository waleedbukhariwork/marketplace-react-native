import { useState } from 'react'
import { useWindowDimensions, type ListViewToken } from 'react-native'

// Index changes once most of the next photo is on screen; logical, so it is right in RTL too.
const VIEWABILITY = { itemVisiblePercentThreshold: 60 }

/** A full-width, paged horizontal photo list and the index of the photo on screen. */
export function usePhotoPager(startIndex = 0) {
	const { width } = useWindowDimensions()
	const [index, setIndex] = useState(startIndex)
	const [onViewableItemsChanged] = useState(
		() =>
			({ viewableItems }: { viewableItems: ListViewToken[] }) => {
				const first = viewableItems[0]
				if (first?.index != null) setIndex(first.index)
			},
	)
	return {
		index,
		width,
		listProps: {
			horizontal: true,
			pagingEnabled: true,
			showsHorizontalScrollIndicator: false,
			keyExtractor: (_: unknown, position: number) => String(position),
			getItemLayout: (_: unknown, position: number) => ({
				length: width,
				offset: width * position,
				index: position,
			}),
			onViewableItemsChanged,
			viewabilityConfig: VIEWABILITY,
		},
	}
}
