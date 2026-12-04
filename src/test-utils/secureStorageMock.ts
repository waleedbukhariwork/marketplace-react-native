const store = new Map<string, string>()

/** Test double for `secureSessionStorage`, loaded with `jest.requireActual` in a `jest.mock`. */
export const secureSessionStorage = {
	getItem: jest.fn(async (key: string) => store.get(key) ?? null),
	setItem: jest.fn(async (key: string, value: string) => {
		store.set(key, value)
	}),
	removeItem: jest.fn(async (key: string) => {
		store.delete(key)
	}),
}

export function resetSecureStorage(entries: Record<string, string> = {}): void {
	store.clear()
	for (const [key, value] of Object.entries(entries)) store.set(key, value)
}

export function readSecureStorage(key: string): string | null {
	return store.get(key) ?? null
}
