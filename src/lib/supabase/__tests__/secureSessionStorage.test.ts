import {
	CHUNK_SIZE,
	createChunkedStorage,
	splitIntoChunks,
	type KeyValueBackend,
} from '../secureSessionStorage'

function memoryBackend() {
	const store = new Map<string, string>()
	const backend: KeyValueBackend = {
		getItemAsync: async (key) => store.get(key) ?? null,
		setItemAsync: async (key, value) => {
			// Mirror the real SecureStore constraint we are working around.
			if (new TextEncoder().encode(value).length > 2048) throw new Error('value too large')
			store.set(key, value)
		},
		deleteItemAsync: async (key) => {
			store.delete(key)
		},
	}
	return { store, backend }
}

const KEY = 'sb-project-auth-token'
const session = (size: number) =>
	JSON.stringify({ access_token: 'a'.repeat(size), user: { name: 'عائشہ 😀' } })

describe('splitIntoChunks', () => {
	it('never splits a surrogate pair', () => {
		const value = `${'a'.repeat(CHUNK_SIZE - 1)}😀tail`
		const chunks = splitIntoChunks(value)
		expect(chunks[0]).toHaveLength(CHUNK_SIZE - 1)
		expect(chunks.join('')).toBe(value)
	})
})

describe('createChunkedStorage', () => {
	it('round-trips a large session that exceeds the single-value limit', async () => {
		const { backend } = memoryBackend()
		const storage = createChunkedStorage(backend)
		const value = session(5000)

		await storage.setItem(KEY, value)
		await expect(storage.getItem(KEY)).resolves.toBe(value)
	})

	it('returns null when nothing is stored', async () => {
		const storage = createChunkedStorage(memoryBackend().backend)
		await expect(storage.getItem(KEY)).resolves.toBeNull()
	})

	it('removes stale chunks when a shorter value is written', async () => {
		const { store, backend } = memoryBackend()
		const storage = createChunkedStorage(backend)
		await storage.setItem(KEY, session(5000))
		const short = session(10)
		await storage.setItem(KEY, short)

		await expect(storage.getItem(KEY)).resolves.toBe(short)
		expect([...store.keys()].filter((k) => k.startsWith(`${KEY}.chunk.`))).toHaveLength(1)
	})

	it('removes every chunk on removeItem', async () => {
		const { store, backend } = memoryBackend()
		const storage = createChunkedStorage(backend)
		await storage.setItem(KEY, session(3000))
		await storage.removeItem(KEY)
		expect(store.size).toBe(0)
	})

	it('treats a missing or corrupt chunk as no session', async () => {
		const { store, backend } = memoryBackend()
		const storage = createChunkedStorage(backend)
		await storage.setItem(KEY, session(3000))

		store.set(`${KEY}.chunk.1`, 'garbage')
		await expect(storage.getItem(KEY)).resolves.toBeNull()

		store.delete(`${KEY}.chunk.1`)
		await expect(storage.getItem(KEY)).resolves.toBeNull()
	})
})
