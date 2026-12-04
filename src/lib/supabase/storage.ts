import { appConfig } from '@/config/app'

import { supabase } from './client'

/** Public URL of a product image rendition (`<storage_key>/<width>.webp`). */
export function productImageUrl(path: string): string {
	return supabase.storage.from(appConfig.images.productBucket).getPublicUrl(path).data.publicUrl
}
