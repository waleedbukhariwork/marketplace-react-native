import NetInfo, { type NetInfoState } from '@react-native-community/netinfo'
import { onlineManager } from '@tanstack/react-query'

import { connectQueryLifecycle } from '../appLifecycle'
import { createQueryClient } from '../queryClient'

type Listener = (state: Pick<NetInfoState, 'isConnected'>) => void

function emitConnectivity(isConnected: boolean | null) {
	const listener = jest.mocked(NetInfo.addEventListener).mock.calls.at(-1)?.[0] as
		Listener | undefined
	if (!listener) throw new Error('NetInfo listener was not registered')
	listener({ isConnected })
}

afterEach(() => onlineManager.setOnline(true))

describe('connectQueryLifecycle', () => {
	it('tracks connectivity through NetInfo', () => {
		connectQueryLifecycle()

		emitConnectivity(false)
		expect(onlineManager.isOnline()).toBe(false)

		emitConnectivity(true)
		expect(onlineManager.isOnline()).toBe(true)
	})

	it('treats unknown connectivity as online so requests are not blocked', () => {
		connectQueryLifecycle()
		emitConnectivity(null)
		expect(onlineManager.isOnline()).toBe(true)
	})
})

describe('createQueryClient network behaviour', () => {
	it('fails mutations immediately while offline instead of pausing them', async () => {
		onlineManager.setOnline(false)
		const client = createQueryClient()
		const mutation = client.getMutationCache().build(client, {
			mutationFn: async () => {
				throw new TypeError('Network request failed')
			},
		})
		await expect(mutation.execute(undefined)).rejects.toThrow('Network request failed')
		// The mutation's garbage-collection timer would otherwise keep the Jest worker alive.
		client.clear()
	})
})
