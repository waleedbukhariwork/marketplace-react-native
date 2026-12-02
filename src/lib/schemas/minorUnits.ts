import { z } from 'zod'

/** An amount in integer minor units (paisa) as the server sends it; exact in a JS number. */
export const minorUnitsSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
