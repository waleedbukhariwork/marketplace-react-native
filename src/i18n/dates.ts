import { copy, formatMessage } from './catalog'

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * A calendar date from the server ("2026-12-04") as "Fri, 4 Dec". The date is already in the
 * business's time zone, so it is read as a plain calendar day: never shifted by the device's zone.
 */
export function formatShortDate(isoDate: string): string {
	const match = ISO_DATE.exec(isoDate)
	if (!match) throw new RangeError(`Expected a YYYY-MM-DD date, got ${isoDate}`)
	const [, year, month, day] = match
	const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
	const weekday = copy.dates.weekdaysShort[date.getUTCDay()]
	const monthName = copy.dates.monthsShort[date.getUTCMonth()]
	if (weekday === undefined || monthName === undefined) {
		throw new RangeError(`Invalid calendar date ${isoDate}`)
	}
	return formatMessage(copy.dates.shortDate, {
		weekday,
		day: date.getUTCDate(),
		month: monthName,
	})
}

/** "Fri, 4 Dec – Mon, 7 Dec", or a single date when both ends are the same day. */
export function formatDateRange(startIso: string, endIso: string): string {
	const start = formatShortDate(startIso)
	if (startIso === endIso) return start
	return formatMessage(copy.dates.range, { start, end: formatShortDate(endIso) })
}
