import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

/*
 * Session storage in the iOS Keychain / Android Keystore. Sessions exceed the ~2 KB
 * SecureStore value limit on some iOS versions, so values are split into chunks:
 * `<key>` holds the chunk count, `<key>.chunk.<n>` the slices. 600 UTF-16 units is at
 * most 1,800 UTF-8 bytes.
 */
export const CHUNK_SIZE = 600

export interface KeyValueBackend {
	getItemAsync(key: string): Promise<string | null>
	setItemAsync(key: string, value: string): Promise<void>
	deleteItemAsync(key: string): Promise<void>
}

const chunkKey = (key: string, index: number) => `${key}.chunk.${index}`

/** Splits without cutting a UTF-16 surrogate pair in half. */
export function splitIntoChunks(value: string, size: number = CHUNK_SIZE): string[] {
	const chunks: string[] = []
	let start = 0
	while (start < value.length) {
		let end = Math.min(start + size, value.length)
		const lastCode = value.charCodeAt(end - 1)
		if (end < value.length && lastCode >= 0xd800 && lastCode <= 0xdbff) end -= 1
		chunks.push(value.slice(start, end))
		start = end
	}
	return chunks.length > 0 ? chunks : ['']
}

export function createChunkedStorage(backend: KeyValueBackend) {
	async function readCount(key: string): Promise<number> {
		const count = Number.parseInt((await backend.getItemAsync(key)) ?? '', 10)
		return Number.isFinite(count) && count > 0 ? count : 0
	}

	async function deleteChunks(key: string, from: number, to: number): Promise<void> {
		for (let i = from; i < to; i++) await backend.deleteItemAsync(chunkKey(key, i))
	}

	return {
		async getItem(key: string): Promise<string | null> {
			const count = await readCount(key)
			if (count === 0) return null
			const parts: string[] = []
			for (let i = 0; i < count; i++) {
				const part = await backend.getItemAsync(chunkKey(key, i))
				if (part === null) return null
				parts.push(part)
			}
			const value = parts.join('')
			// An interrupted write can leave mixed chunks: report no session instead of corrupt data.
			try {
				JSON.parse(value)
			} catch {
				return null
			}
			return value
		},

		async setItem(key: string, value: string): Promise<void> {
			const previousCount = await readCount(key)
			const chunks = splitIntoChunks(value)
			for (const [index, chunk] of chunks.entries()) {
				await backend.setItemAsync(chunkKey(key, index), chunk)
			}
			await backend.setItemAsync(key, String(chunks.length))
			await deleteChunks(key, chunks.length, previousCount)
		},

		async removeItem(key: string): Promise<void> {
			await deleteChunks(key, 0, await readCount(key))
			await backend.deleteItemAsync(key)
		},
	}
}

// Web is not a production target; SecureStore is unavailable there.
const webStorage = {
	getItem: async (key: string) => globalThis.localStorage?.getItem(key) ?? null,
	setItem: async (key: string, value: string) => globalThis.localStorage?.setItem(key, value),
	removeItem: async (key: string) => globalThis.localStorage?.removeItem(key),
}

export const secureSessionStorage =
	Platform.OS === 'web' ? webStorage : createChunkedStorage(SecureStore)
