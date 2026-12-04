import { hashKey, type QueryClient, type QueryKey } from '@tanstack/react-query'

interface Pending<T, C> {
	confirmed: T | undefined
	changes: C[]
}

export interface PendingChanges<T, C> {
	/** Records a change; returns what to show: the last accepted value with every pending change. */
	start: (queryClient: QueryClient, key: QueryKey, change: C) => T | undefined
	/**
	 * Settles a change. `accept` turns the last accepted value into the new one when the server
	 * took it; omitted, the change failed and is dropped. `idle` means nothing else is pending.
	 */
	finish: (
		queryClient: QueryClient,
		key: QueryKey,
		change: C,
		accept?: (confirmed: T | undefined) => T | undefined,
	) => { shown: T | undefined; idle: boolean }
}

/**
 * Overlapping optimistic changes: what is shown is redrawn from the last accepted value plus the
 * pending changes, so a late answer or a failure never undoes a later change.
 */
export function createPendingChanges<T, C>(
	apply: (value: T, change: C) => T,
): PendingChanges<T, C> {
	const byClient = new WeakMap<QueryClient, Map<string, Pending<T, C>>>()
	const tableFor = (queryClient: QueryClient) => {
		let table = byClient.get(queryClient)
		if (!table) {
			table = new Map()
			byClient.set(queryClient, table)
		}
		return table
	}
	const shown = ({ confirmed, changes }: Pending<T, C>) =>
		confirmed === undefined ? undefined : changes.reduce(apply, confirmed)

	return {
		start: (queryClient, key, change) => {
			const table = tableFor(queryClient)
			const hash = hashKey(key)
			const pending = table.get(hash) ?? {
				confirmed: queryClient.getQueryData<T>(key),
				changes: [],
			}
			pending.changes.push(change)
			table.set(hash, pending)
			return shown(pending)
		},
		finish: (queryClient, key, change, accept) => {
			const table = tableFor(queryClient)
			const hash = hashKey(key)
			const pending = table.get(hash) ?? { confirmed: undefined, changes: [] }
			const settled = {
				confirmed: accept ? accept(pending.confirmed) : pending.confirmed,
				changes: pending.changes.filter((other) => other !== change),
			}
			if (settled.changes.length === 0) table.delete(hash)
			else table.set(hash, settled)
			return { shown: shown(settled), idle: settled.changes.length === 0 }
		},
	}
}
