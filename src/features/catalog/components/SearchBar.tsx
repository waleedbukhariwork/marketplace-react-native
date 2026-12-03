import { StyleSheet, View } from 'react-native'

import { Chip, IconButton, SearchField, type SearchFieldProps } from '@/components/ui'
import { copy } from '@/i18n'
import { flipInRtl, layout, spacing, useThemedStyles, type Theme } from '@/theme'

import { leaveSearch } from './searchNavigation'

const t = copy.catalog.search

export type SearchBarProps = Omit<SearchFieldProps, 'accessibilityLabel' | 'placeholder'>

/** Back out of search, then the search field (editable, or a button that opens search). */
export function SearchBar(props: SearchBarProps) {
	const styles = useThemedStyles(createStyles)
	return (
		<View style={styles.bar}>
			<IconButton
				icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
				accessibilityLabel={t.back}
				onPress={leaveSearch}
				style={flipInRtl}
			/>
			<SearchField accessibilityLabel={t.fieldLabel} placeholder={t.placeholder} {...props} />
		</View>
	)
}

export function PopularSearches({ onSearch }: { onSearch: (query: string) => void }) {
	return (
		<View style={chipStyles.chips}>
			{t.popular.map((item) => (
				<Chip key={item} label={item} onPress={() => onSearch(item)} />
			))}
		</View>
	)
}

const chipStyles = StyleSheet.create({
	chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
})

const createStyles = ({ colors }: Theme) =>
	StyleSheet.create({
		bar: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: spacing.xs,
			paddingStart: spacing.xs,
			paddingEnd: layout.screenPaddingHorizontal,
			paddingVertical: spacing.sm,
			borderBottomWidth: StyleSheet.hairlineWidth,
			borderBottomColor: colors.border,
		},
	})
