import { render, screen } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

import { SearchField } from '../SearchField'
import { TextField } from '../TextField'

// A line height on a single-line iOS field clips the bottom of letters such as g, y and p.
it.each([
	['SearchField', <SearchField key='s' accessibilityLabel='Search' value='gyp' />, 'Search'],
	['TextField', <TextField key='t' label='Name' value='gyp' />, 'Name'],
])('%s sets no line height on its input', async (_, element, name) => {
	await render(element)

	const style = StyleSheet.flatten(screen.getByLabelText(name).props.style)
	expect(style.lineHeight).toBeUndefined()
	expect(style.fontSize).toBeGreaterThan(0)
})
