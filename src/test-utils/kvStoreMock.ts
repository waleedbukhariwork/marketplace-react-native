/** Stands in for `expo-sqlite/kv-store` (no SQLite in Jest): one in-memory map for every store. */
export const deviceStorage = new Map<string, string>()
/** Keys in the order they were written or removed, for tests that count device writes. */
export const deviceWrites: string[] = []

export class SQLiteStorage {
	getItemSync(key: string): string | null {
		return deviceStorage.get(key) ?? null
	}
	setItemSync(key: string, value: string): void {
		deviceWrites.push(key)
		deviceStorage.set(key, value)
	}
	removeItemSync(key: string): void {
		deviceWrites.push(key)
		deviceStorage.delete(key)
	}
}
