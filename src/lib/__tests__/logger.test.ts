import { AppError } from '@/lib/errors'

import { logger, setErrorReporter } from '../logger'

const backendError = new AppError('permission denied for table orders: hint row 42', {
	kind: 'database',
	userMessage: 'Something went wrong',
	code: '42501',
	status: 403,
	cause: { details: 'Key (buyer_id)=(user-1)', hint: 'check the policy' },
})

let report: jest.Mock
beforeEach(() => {
	report = jest.fn()
	setErrorReporter(report)
	jest.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
	setErrorReporter(null)
	jest.restoreAllMocks()
})

it('reports an AppError as its summary, without backend text', () => {
	logger.error('Request failed', backendError, { request: 'orders.page' })

	const [error, context] = report.mock.calls[0] as [Error, Record<string, unknown>]
	expect(error).not.toBe(backendError)
	expect(error.message).toBe('Request failed')
	expect(error.cause).toBeUndefined()
	expect(context).toEqual({
		message: 'Request failed',
		kind: 'database',
		code: '42501',
		status: 403,
		request: 'orders.page',
	})
	expect(JSON.stringify([error.message, error.stack, context])).not.toMatch(/user-1|hint|policy/)
})

it('passes other errors through unchanged', () => {
	const failure = new Error('disk full')
	logger.error('Device storage write failed', failure, { key: 'k' })
	expect(report).toHaveBeenCalledWith(failure, { message: 'Device storage write failed', key: 'k' })
})

it('reports a message logged without an error', () => {
	logger.error('Could not sign out')
	expect(report).toHaveBeenCalledWith(new Error('Could not sign out'), {
		message: 'Could not sign out',
	})
})
