import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'

import { OtpInput, sanitizeCode } from '../OtpInput'

const LABEL = 'Verification code'

function Harness({
	onComplete,
	editable,
	initial = '',
	error,
}: {
	onComplete?: (code: string) => void
	editable?: boolean
	initial?: string
	error?: string
}) {
	const [value, setValue] = useState(initial)
	return (
		<OtpInput
			label={LABEL}
			value={value}
			onChangeText={setValue}
			length={6}
			onComplete={onComplete}
			editable={editable}
			error={error}
			testID='otp'
		/>
	)
}

const input = () => screen.getByLabelText('Verification code, 6 digits')
const cellText = (index: number) =>
	screen.getByTestId(`otp-cell-${index}`, { includeHiddenElements: true })

describe('sanitizeCode', () => {
	it.each([
		['482 915', '482915'],
		['482-915', '482915'],
		['  4 8 2 9 1 5  ', '482915'],
		['48291599', '482915'],
		['abc', ''],
	])('%j → %j', (raw, code) => expect(sanitizeCode(raw, 6)).toBe(code))
})

describe('OtpInput', () => {
	it('exposes a single field labelled with its purpose and length', async () => {
		await render(<Harness />)
		expect(input()).toBeOnTheScreen()
		expect(screen.queryByLabelText(LABEL)).toBeNull()
	})

	it('fills all cells from a pasted code with separators and completes once', async () => {
		const onComplete = jest.fn()
		await render(<Harness onComplete={onComplete} />)
		await fireEvent.changeText(input(), '482 915')
		expect(input()).toHaveDisplayValue('482915')
		expect(cellText(0)).toHaveTextContent('4')
		expect(cellText(5)).toHaveTextContent('5')
		expect(onComplete).toHaveBeenCalledTimes(1)
		expect(onComplete).toHaveBeenCalledWith('482915')
	})

	it('completes on the last typed digit, not before', async () => {
		const onComplete = jest.fn()
		await render(<Harness onComplete={onComplete} />)
		await fireEvent.changeText(input(), '48291')
		expect(onComplete).not.toHaveBeenCalled()
		await fireEvent.changeText(input(), '482915')
		expect(onComplete).toHaveBeenCalledTimes(1)
	})

	it('ignores extra digits and does not complete again once full', async () => {
		const onComplete = jest.fn()
		await render(<Harness onComplete={onComplete} initial='482915' />)
		await fireEvent.changeText(input(), '4829157')
		expect(input()).toHaveDisplayValue('482915')
		expect(onComplete).not.toHaveBeenCalled()
	})

	it('drops non-digits entirely', async () => {
		await render(<Harness />)
		await fireEvent.changeText(input(), 'abc')
		expect(input()).toHaveDisplayValue('')
	})

	it('backspace removes the last digit', async () => {
		await render(<Harness initial='482915' />)
		await fireEvent.changeText(input(), '48291')
		expect(cellText(5)).toHaveTextContent('')
		expect(cellText(4)).toHaveTextContent('1')
	})

	it('can be disabled', async () => {
		await render(<Harness editable={false} />)
		expect(input()).toBeDisabled()
	})

	it('announces a validation error', async () => {
		await render(<Harness error='Enter the 6-digit code from your email' />)
		expect(screen.getByText('Enter the 6-digit code from your email')).toBeOnTheScreen()
		expect(input().props['aria-invalid']).toBe(true)
	})

	it('uses the one-time-code autofill hint and number pad', async () => {
		await render(<Harness />)
		expect(input().props.keyboardType).toBe('number-pad')
		expect(input().props.autoComplete).toBe('one-time-code')
	})
})
