export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
	public: {
		Tables: {
			addresses: {
				Row: {
					area: string
					city_id: string
					country_code: string
					created_at: string
					id: string
					is_default: boolean
					label: Database['public']['Enums']['address_label']
					landmark: string | null
					phone_e164: string
					postal_code: string | null
					recipient_name: string
					street: string
					updated_at: string
					user_id: string
				}
				ComputedFields: never
				Insert: {
					area: string
					city_id: string
					country_code?: string
					created_at?: string
					id?: string
					is_default?: boolean
					label?: Database['public']['Enums']['address_label']
					landmark?: string | null
					phone_e164: string
					postal_code?: string | null
					recipient_name: string
					street: string
					updated_at?: string
					user_id?: string
				}
				Update: {
					area?: string
					city_id?: string
					country_code?: string
					created_at?: string
					id?: string
					is_default?: boolean
					label?: Database['public']['Enums']['address_label']
					landmark?: string | null
					phone_e164?: string
					postal_code?: string | null
					recipient_name?: string
					street?: string
					updated_at?: string
					user_id?: string
				}
				Relationships: [
					{
						foreignKeyName: 'addresses_city_id_fkey'
						columns: ['city_id']
						isOneToOne: false
						referencedRelation: 'cities'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'addresses_user_id_fkey'
						columns: ['user_id']
						isOneToOne: false
						referencedRelation: 'profiles'
						referencedColumns: ['id']
					},
				]
			}
			brands: {
				Row: {
					created_at: string
					id: string
					is_active: boolean
					name: string
					slug: string
					updated_at: string
				}
				ComputedFields: never
				Insert: {
					created_at?: string
					id?: string
					is_active?: boolean
					name: string
					slug: string
					updated_at?: string
				}
				Update: {
					created_at?: string
					id?: string
					is_active?: boolean
					name?: string
					slug?: string
					updated_at?: string
				}
				Relationships: []
			}
			cart_items: {
				Row: {
					added_at: string
					added_price_minor: number
					quantity: number
					updated_at: string
					user_id: string
					variant_id: string
				}
				ComputedFields: never
				Insert: {
					added_at?: string
					added_price_minor?: number
					quantity: number
					updated_at?: string
					user_id?: string
					variant_id: string
				}
				Update: {
					added_at?: string
					added_price_minor?: number
					quantity?: number
					updated_at?: string
					user_id?: string
					variant_id?: string
				}
				Relationships: [
					{
						foreignKeyName: 'cart_items_user_id_fkey'
						columns: ['user_id']
						isOneToOne: false
						referencedRelation: 'profiles'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'cart_items_variant_id_fkey'
						columns: ['variant_id']
						isOneToOne: false
						referencedRelation: 'product_variants'
						referencedColumns: ['id']
					},
				]
			}
			categories: {
				Row: {
					chain_active: boolean
					created_at: string
					depth: number
					icon_key: string
					id: string
					is_active: boolean
					name: string
					parent_id: string | null
					path: string[]
					position: number
					slug: string
					updated_at: string
				}
				ComputedFields: never
				Insert: {
					chain_active?: boolean
					created_at?: string
					depth?: number
					icon_key?: string
					id?: string
					is_active?: boolean
					name: string
					parent_id?: string | null
					path?: string[]
					position?: number
					slug: string
					updated_at?: string
				}
				Update: {
					chain_active?: boolean
					created_at?: string
					depth?: number
					icon_key?: string
					id?: string
					is_active?: boolean
					name?: string
					parent_id?: string | null
					path?: string[]
					position?: number
					slug?: string
					updated_at?: string
				}
				Relationships: [
					{
						foreignKeyName: 'categories_parent_id_fkey'
						columns: ['parent_id']
						isOneToOne: false
						referencedRelation: 'categories'
						referencedColumns: ['id']
					},
				]
			}
			category_spec_attributes: {
				Row: {
					attribute_id: string
					category_id: string
					position: number
				}
				ComputedFields: never
				Insert: {
					attribute_id: string
					category_id: string
					position?: number
				}
				Update: {
					attribute_id?: string
					category_id?: string
					position?: number
				}
				Relationships: [
					{
						foreignKeyName: 'category_spec_attributes_attribute_id_fkey'
						columns: ['attribute_id']
						isOneToOne: false
						referencedRelation: 'spec_attributes'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'category_spec_attributes_category_id_fkey'
						columns: ['category_id']
						isOneToOne: false
						referencedRelation: 'categories'
						referencedColumns: ['id']
					},
				]
			}
			checkouts: {
				Row: {
					address_id: string
					address_snapshot: NonNullable<Json>
					created_at: string
					currency: string
					delivery_fee_minor: number
					id: string
					idempotency_key: string
					payment_method: string
					subtotal_minor: number
					total_minor: number
					user_id: string | null
				}
				ComputedFields: never
				Insert: {
					address_id: string
					address_snapshot: NonNullable<Json>
					created_at?: string
					currency?: string
					delivery_fee_minor: number
					id?: string
					idempotency_key: string
					payment_method?: string
					subtotal_minor: number
					total_minor: number
					user_id?: string | null
				}
				Update: {
					address_id?: string
					address_snapshot?: NonNullable<Json>
					created_at?: string
					currency?: string
					delivery_fee_minor?: number
					id?: string
					idempotency_key?: string
					payment_method?: string
					subtotal_minor?: number
					total_minor?: number
					user_id?: string | null
				}
				Relationships: [
					{
						foreignKeyName: 'checkouts_user_id_fkey'
						columns: ['user_id']
						isOneToOne: false
						referencedRelation: 'profiles'
						referencedColumns: ['id']
					},
				]
			}
			cities: {
				Row: {
					cod_available: boolean
					created_at: string
					id: string
					is_active: boolean
					name: string
					province: string
					updated_at: string
					zone_id: string
				}
				ComputedFields: never
				Insert: {
					cod_available?: boolean
					created_at?: string
					id?: string
					is_active?: boolean
					name: string
					province: string
					updated_at?: string
					zone_id: string
				}
				Update: {
					cod_available?: boolean
					created_at?: string
					id?: string
					is_active?: boolean
					name?: string
					province?: string
					updated_at?: string
					zone_id?: string
				}
				Relationships: [
					{
						foreignKeyName: 'cities_zone_id_fkey'
						columns: ['zone_id']
						isOneToOne: false
						referencedRelation: 'delivery_zones'
						referencedColumns: ['id']
					},
				]
			}
			delivery_zones: {
				Row: {
					created_at: string
					currency: string
					fee_minor: number
					free_over_minor: number | null
					id: string
					is_active: boolean
					key: string
					max_days: number
					min_days: number
					updated_at: string
				}
				ComputedFields: never
				Insert: {
					created_at?: string
					currency?: string
					fee_minor: number
					free_over_minor?: number | null
					id?: string
					is_active?: boolean
					key: string
					max_days: number
					min_days: number
					updated_at?: string
				}
				Update: {
					created_at?: string
					currency?: string
					fee_minor?: number
					free_over_minor?: number | null
					id?: string
					is_active?: boolean
					key?: string
					max_days?: number
					min_days?: number
					updated_at?: string
				}
				Relationships: []
			}
			notification_preferences: {
				Row: {
					offers: boolean
					order_updates: boolean
					price_drops: boolean
					updated_at: string
					user_id: string
				}
				ComputedFields: never
				Insert: {
					offers?: boolean
					order_updates?: boolean
					price_drops?: boolean
					updated_at?: string
					user_id?: string
				}
				Update: {
					offers?: boolean
					order_updates?: boolean
					price_drops?: boolean
					updated_at?: string
					user_id?: string
				}
				Relationships: [
					{
						foreignKeyName: 'notification_preferences_user_id_fkey'
						columns: ['user_id']
						isOneToOne: true
						referencedRelation: 'profiles'
						referencedColumns: ['id']
					},
				]
			}
			order_items: {
				Row: {
					brand: string | null
					currency: string
					id: string
					image_key: string | null
					line_total_minor: number
					option_names: string[]
					option_values: string[]
					order_id: string
					product_id: string
					quantity: number
					title: string
					unit_price_minor: number
					variant_id: string
					warranty_months: number
					warranty_type: Database['public']['Enums']['warranty_type']
				}
				ComputedFields: never
				Insert: {
					brand?: string | null
					currency?: string
					id?: string
					image_key?: string | null
					line_total_minor: number
					option_names?: string[]
					option_values?: string[]
					order_id: string
					product_id: string
					quantity: number
					title: string
					unit_price_minor: number
					variant_id: string
					warranty_months: number
					warranty_type: Database['public']['Enums']['warranty_type']
				}
				Update: {
					brand?: string | null
					currency?: string
					id?: string
					image_key?: string | null
					line_total_minor?: number
					option_names?: string[]
					option_values?: string[]
					order_id?: string
					product_id?: string
					quantity?: number
					title?: string
					unit_price_minor?: number
					variant_id?: string
					warranty_months?: number
					warranty_type?: Database['public']['Enums']['warranty_type']
				}
				Relationships: [
					{
						foreignKeyName: 'order_items_order_id_fkey'
						columns: ['order_id']
						isOneToOne: false
						referencedRelation: 'orders'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'order_items_product_id_fkey'
						columns: ['product_id']
						isOneToOne: false
						referencedRelation: 'products'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'order_items_variant_id_fkey'
						columns: ['variant_id']
						isOneToOne: false
						referencedRelation: 'product_variants'
						referencedColumns: ['id']
					},
				]
			}
			order_status_events: {
				Row: {
					actor: Database['public']['Enums']['order_actor']
					created_at: string
					id: string
					order_id: string
					reason_key: string | null
					status: Database['public']['Enums']['order_status']
				}
				ComputedFields: never
				Insert: {
					actor: Database['public']['Enums']['order_actor']
					created_at?: string
					id?: string
					order_id: string
					reason_key?: string | null
					status: Database['public']['Enums']['order_status']
				}
				Update: {
					actor?: Database['public']['Enums']['order_actor']
					created_at?: string
					id?: string
					order_id?: string
					reason_key?: string | null
					status?: Database['public']['Enums']['order_status']
				}
				Relationships: [
					{
						foreignKeyName: 'order_status_events_order_id_fkey'
						columns: ['order_id']
						isOneToOne: false
						referencedRelation: 'orders'
						referencedColumns: ['id']
					},
				]
			}
			orders: {
				Row: {
					checkout_id: string
					cod_amount_minor: number
					currency: string
					delivery_fee_minor: number
					delivery_max_date: string
					delivery_min_date: string
					id: string
					number: string
					placed_at: string
					status: Database['public']['Enums']['order_status']
					store_id: string
					store_name: string
					subtotal_minor: number
					updated_at: string
					user_id: string | null
				}
				ComputedFields: never
				Insert: {
					checkout_id: string
					cod_amount_minor: number
					currency?: string
					delivery_fee_minor: number
					delivery_max_date: string
					delivery_min_date: string
					id?: string
					number: string
					placed_at?: string
					status?: Database['public']['Enums']['order_status']
					store_id: string
					store_name: string
					subtotal_minor: number
					updated_at?: string
					user_id?: string | null
				}
				Update: {
					checkout_id?: string
					cod_amount_minor?: number
					currency?: string
					delivery_fee_minor?: number
					delivery_max_date?: string
					delivery_min_date?: string
					id?: string
					number?: string
					placed_at?: string
					status?: Database['public']['Enums']['order_status']
					store_id?: string
					store_name?: string
					subtotal_minor?: number
					updated_at?: string
					user_id?: string | null
				}
				Relationships: [
					{
						foreignKeyName: 'orders_checkout_fkey'
						columns: ['checkout_id', 'user_id']
						isOneToOne: false
						referencedRelation: 'checkouts'
						referencedColumns: ['id', 'user_id']
					},
					{
						foreignKeyName: 'orders_store_id_fkey'
						columns: ['store_id']
						isOneToOne: false
						referencedRelation: 'stores'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'orders_user_id_fkey'
						columns: ['user_id']
						isOneToOne: false
						referencedRelation: 'profiles'
						referencedColumns: ['id']
					},
				]
			}
			product_images: {
				Row: {
					alt_text: string
					created_at: string
					height: number
					id: string
					placeholder_color: string | null
					position: number
					product_id: string
					storage_key: string
					variant_id: string | null
					width: number
				}
				ComputedFields: never
				Insert: {
					alt_text: string
					created_at?: string
					height: number
					id?: string
					placeholder_color?: string | null
					position: number
					product_id: string
					storage_key: string
					variant_id?: string | null
					width: number
				}
				Update: {
					alt_text?: string
					created_at?: string
					height?: number
					id?: string
					placeholder_color?: string | null
					position?: number
					product_id?: string
					storage_key?: string
					variant_id?: string | null
					width?: number
				}
				Relationships: [
					{
						foreignKeyName: 'product_images_product_id_fkey'
						columns: ['product_id']
						isOneToOne: false
						referencedRelation: 'products'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'product_images_variant_id_fkey'
						columns: ['variant_id']
						isOneToOne: false
						referencedRelation: 'product_variants'
						referencedColumns: ['id']
					},
				]
			}
			product_specs: {
				Row: {
					attribute_id: string
					id: number
					position: number
					product_id: string
					value_bool: boolean | null
					value_number: number | null
					value_text: string | null
				}
				ComputedFields: never
				Insert: {
					attribute_id: string
					id?: never
					position?: number
					product_id: string
					value_bool?: boolean | null
					value_number?: number | null
					value_text?: string | null
				}
				Update: {
					attribute_id?: string
					id?: never
					position?: number
					product_id?: string
					value_bool?: boolean | null
					value_number?: number | null
					value_text?: string | null
				}
				Relationships: [
					{
						foreignKeyName: 'product_specs_attribute_id_fkey'
						columns: ['attribute_id']
						isOneToOne: false
						referencedRelation: 'spec_attributes'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'product_specs_product_id_fkey'
						columns: ['product_id']
						isOneToOne: false
						referencedRelation: 'products'
						referencedColumns: ['id']
					},
				]
			}
			product_variants: {
				Row: {
					availability: Database['public']['Enums']['stock_availability'] | null
					compare_at_minor: number | null
					created_at: string
					currency: string
					id: string
					is_active: boolean
					low_stock_count: number | null
					max_per_order: number
					option_values: string[]
					position: number
					price_minor: number
					product_id: string
					purchasable_max: number | null
					sku: string
					stock_on_hand: number
					updated_at: string
				}
				ComputedFields: never
				Insert: {
					availability?: never
					compare_at_minor?: number | null
					created_at?: string
					currency?: string
					id?: string
					is_active?: boolean
					low_stock_count?: never
					max_per_order?: number
					option_values?: string[]
					position?: number
					price_minor: number
					product_id: string
					purchasable_max?: never
					sku: string
					stock_on_hand?: number
					updated_at?: string
				}
				Update: {
					availability?: never
					compare_at_minor?: number | null
					created_at?: string
					currency?: string
					id?: string
					is_active?: boolean
					low_stock_count?: never
					max_per_order?: number
					option_values?: string[]
					position?: number
					price_minor?: number
					product_id?: string
					purchasable_max?: never
					sku?: string
					stock_on_hand?: number
					updated_at?: string
				}
				Relationships: [
					{
						foreignKeyName: 'product_variants_product_id_fkey'
						columns: ['product_id']
						isOneToOne: false
						referencedRelation: 'products'
						referencedColumns: ['id']
					},
				]
			}
			products: {
				Row: {
					brand_id: string | null
					category_id: string
					category_path: string[]
					compare_at_minor: number | null
					condition: Database['public']['Enums']['product_condition']
					condition_grade: string | null
					created_at: string
					currency: string
					deleted_at: string | null
					description: string | null
					id: string
					in_stock: boolean
					is_listed: boolean
					option_names: string[]
					price_minor: number | null
					pta_status: Database['public']['Enums']['pta_status']
					published_at: string | null
					rating_avg: number
					rating_count: number
					search_document: unknown
					slug: string
					sold_count: number
					status: Database['public']['Enums']['product_status']
					store_id: string
					title: string
					updated_at: string
					warranty_months: number
					warranty_type: Database['public']['Enums']['warranty_type']
				}
				ComputedFields: never
				Insert: {
					brand_id?: string | null
					category_id: string
					category_path?: string[]
					compare_at_minor?: number | null
					condition?: Database['public']['Enums']['product_condition']
					condition_grade?: string | null
					created_at?: string
					currency?: string
					deleted_at?: string | null
					description?: string | null
					id?: string
					in_stock?: boolean
					is_listed?: boolean
					option_names?: string[]
					price_minor?: number | null
					pta_status?: Database['public']['Enums']['pta_status']
					published_at?: string | null
					rating_avg?: number
					rating_count?: number
					search_document?: unknown
					slug: string
					sold_count?: number
					status?: Database['public']['Enums']['product_status']
					store_id: string
					title: string
					updated_at?: string
					warranty_months?: number
					warranty_type?: Database['public']['Enums']['warranty_type']
				}
				Update: {
					brand_id?: string | null
					category_id?: string
					category_path?: string[]
					compare_at_minor?: number | null
					condition?: Database['public']['Enums']['product_condition']
					condition_grade?: string | null
					created_at?: string
					currency?: string
					deleted_at?: string | null
					description?: string | null
					id?: string
					in_stock?: boolean
					is_listed?: boolean
					option_names?: string[]
					price_minor?: number | null
					pta_status?: Database['public']['Enums']['pta_status']
					published_at?: string | null
					rating_avg?: number
					rating_count?: number
					search_document?: unknown
					slug?: string
					sold_count?: number
					status?: Database['public']['Enums']['product_status']
					store_id?: string
					title?: string
					updated_at?: string
					warranty_months?: number
					warranty_type?: Database['public']['Enums']['warranty_type']
				}
				Relationships: [
					{
						foreignKeyName: 'products_brand_id_fkey'
						columns: ['brand_id']
						isOneToOne: false
						referencedRelation: 'brands'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'products_category_id_fkey'
						columns: ['category_id']
						isOneToOne: false
						referencedRelation: 'categories'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'products_store_id_fkey'
						columns: ['store_id']
						isOneToOne: false
						referencedRelation: 'stores'
						referencedColumns: ['id']
					},
				]
			}
			profiles: {
				Row: {
					account_type: Database['public']['Enums']['account_type']
					avatar_url: string | null
					created_at: string
					full_name: string | null
					id: string
					updated_at: string
				}
				ComputedFields: never
				Insert: {
					account_type?: Database['public']['Enums']['account_type']
					avatar_url?: string | null
					created_at?: string
					full_name?: string | null
					id: string
					updated_at?: string
				}
				Update: {
					account_type?: Database['public']['Enums']['account_type']
					avatar_url?: string | null
					created_at?: string
					full_name?: string | null
					id?: string
					updated_at?: string
				}
				Relationships: []
			}
			spec_attributes: {
				Row: {
					created_at: string
					data_type: Database['public']['Enums']['spec_data_type']
					group_key: string
					id: string
					is_active: boolean
					is_filterable: boolean
					key: string
					label: string
					unit: string | null
					updated_at: string
				}
				ComputedFields: never
				Insert: {
					created_at?: string
					data_type: Database['public']['Enums']['spec_data_type']
					group_key?: string
					id?: string
					is_active?: boolean
					is_filterable?: boolean
					key: string
					label: string
					unit?: string | null
					updated_at?: string
				}
				Update: {
					created_at?: string
					data_type?: Database['public']['Enums']['spec_data_type']
					group_key?: string
					id?: string
					is_active?: boolean
					is_filterable?: boolean
					key?: string
					label?: string
					unit?: string | null
					updated_at?: string
				}
				Relationships: []
			}
			stores: {
				Row: {
					city_id: string | null
					created_at: string
					description: string | null
					id: string
					logo_url: string | null
					owner_id: string
					slug: string
					status: Database['public']['Enums']['store_status']
					store_name: string
					updated_at: string
				}
				ComputedFields: never
				Insert: {
					city_id?: string | null
					created_at?: string
					description?: string | null
					id?: string
					logo_url?: string | null
					owner_id?: string
					slug: string
					status?: Database['public']['Enums']['store_status']
					store_name: string
					updated_at?: string
				}
				Update: {
					city_id?: string | null
					created_at?: string
					description?: string | null
					id?: string
					logo_url?: string | null
					owner_id?: string
					slug?: string
					status?: Database['public']['Enums']['store_status']
					store_name?: string
					updated_at?: string
				}
				Relationships: [
					{
						foreignKeyName: 'stores_city_id_fkey'
						columns: ['city_id']
						isOneToOne: false
						referencedRelation: 'cities'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'stores_owner_id_fkey'
						columns: ['owner_id']
						isOneToOne: true
						referencedRelation: 'profiles'
						referencedColumns: ['id']
					},
				]
			}
			wishlist_items: {
				Row: {
					created_at: string
					product_id: string
					saved_price_minor: number
					user_id: string
				}
				ComputedFields: never
				Insert: {
					created_at?: string
					product_id: string
					saved_price_minor?: number
					user_id?: string
				}
				Update: {
					created_at?: string
					product_id?: string
					saved_price_minor?: number
					user_id?: string
				}
				Relationships: [
					{
						foreignKeyName: 'wishlist_items_product_id_fkey'
						columns: ['product_id']
						isOneToOne: false
						referencedRelation: 'products'
						referencedColumns: ['id']
					},
					{
						foreignKeyName: 'wishlist_items_user_id_fkey'
						columns: ['user_id']
						isOneToOne: false
						referencedRelation: 'profiles'
						referencedColumns: ['id']
					},
				]
			}
		}
		Views: {
			[_ in never]: never
		}
		Functions: {
			cart_add: {
				Args: { p_city_id?: string; p_quantity?: number; p_variant_id: string }
				Returns: Json
			}
			cart_set_quantity: {
				Args: { p_city_id?: string; p_quantity: number; p_variant_id: string }
				Returns: Json
			}
			catalog_facets: {
				Args: { p_category_slug?: string; p_correct?: boolean; p_query?: string }
				Returns: Json
			}
			catalog_home: { Args: Record<PropertyKey, never>; Returns: Json }
			checkout_quote: { Args: { p_address_id: string }; Returns: Json }
			correct_search_query: { Args: { p_query: string }; Returns: string }
			count_products: {
				Args: {
					p_brand_slugs?: string[]
					p_category_slug?: string
					p_conditions?: Database['public']['Enums']['product_condition'][]
					p_correct?: boolean
					p_in_stock_only?: boolean
					p_max_price_minor?: number
					p_min_price_minor?: number
					p_min_rating?: number
					p_pta_approved_only?: boolean
					p_query?: string
					p_specs?: Json
					p_warranty_types?: Database['public']['Enums']['warranty_type'][]
				}
				Returns: number
			}
			delete_account: { Args: Record<PropertyKey, never>; Returns: undefined }
			delivery_estimate: { Args: { p_city_id: string }; Returns: Json }
			get_cart: { Args: { p_city_id?: string }; Returns: Json }
			get_checkout: { Args: { p_checkout_id: string }; Returns: Json }
			get_order: { Args: { p_order_id: string }; Returns: Json }
			get_product: { Args: { p_slug: string }; Returns: Json }
			list_orders: {
				Args: { p_cursor?: string; p_limit?: number; p_status_group?: string }
				Returns: Json
			}
			list_products: {
				Args: {
					p_brand_slugs?: string[]
					p_category_slug?: string
					p_conditions?: Database['public']['Enums']['product_condition'][]
					p_correct?: boolean
					p_cursor?: string
					p_in_stock_only?: boolean
					p_limit?: number
					p_max_price_minor?: number
					p_min_price_minor?: number
					p_min_rating?: number
					p_pta_approved_only?: boolean
					p_query?: string
					p_sort?: string
					p_specs?: Json
					p_warranty_types?: Database['public']['Enums']['warranty_type'][]
				}
				Returns: Json
			}
			list_wishlist: { Args: { p_cursor?: string; p_limit?: number }; Returns: Json }
			merge_cart: { Args: { p_city_id?: string; p_lines: Json }; Returns: Json }
			order_counts: { Args: Record<PropertyKey, never>; Returns: Json }
			place_order: {
				Args: { p_address_id: string; p_expected_total_minor: number; p_idempotency_key: string }
				Returns: Json
			}
			product_cards: { Args: { p_ids: string[] }; Returns: Json }
			quote_cart: { Args: { p_city_id?: string; p_lines: Json }; Returns: Json }
			search_suggestions: { Args: { p_query: string }; Returns: Json }
		}
		Enums: {
			account_type: 'customer' | 'vendor'
			address_label: 'home' | 'work' | 'other'
			order_actor: 'system' | 'buyer' | 'seller' | 'admin'
			order_status:
				| 'placed'
				| 'confirmed'
				| 'packed'
				| 'shipped'
				| 'out_for_delivery'
				| 'delivered'
				| 'cancelled'
				| 'delivery_failed'
				| 'returned'
			product_condition: 'new' | 'open_box' | 'refurbished' | 'used'
			product_status: 'draft' | 'pending_review' | 'active' | 'rejected' | 'archived'
			pta_status: 'approved' | 'not_required' | 'non_pta'
			spec_data_type: 'text' | 'number' | 'boolean'
			stock_availability: 'in_stock' | 'low_stock' | 'out_of_stock'
			store_status: 'pending' | 'active' | 'suspended' | 'closed'
			warranty_type: 'brand_official' | 'seller' | 'international' | 'none'
		}
		CompositeTypes: {
			[_ in never]: never
		}
	}
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
	DefaultSchemaTableNameOrOptions extends
		| keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
		| { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals
	}
		? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
				DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
		: never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
			DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
			Row: infer R
		}
		? R
		: never
	: DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
		? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
				Row: infer R
			}
			? R
			: never
		: never

export type TablesInsert<
	DefaultSchemaTableNameOrOptions extends
		keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
		: never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
			Insert: infer I
		}
		? I
		: never
	: DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
		? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
				Insert: infer I
			}
			? I
			: never
		: never

export type TablesUpdate<
	DefaultSchemaTableNameOrOptions extends
		keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
		: never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
			Update: infer U
		}
		? U
		: never
	: DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
		? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
				Update: infer U
			}
			? U
			: never
		: never

export type Enums<
	DefaultSchemaEnumNameOrOptions extends
		keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
	EnumName extends (DefaultSchemaEnumNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
		: never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
	: DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
		? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
		: never

export type CompositeTypes<
	PublicCompositeTypeNameOrOptions extends
		keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
	CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals
	}
		? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
		: never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
	? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
	: PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
		? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
		: never

export const Constants = {
	public: {
		Enums: {
			account_type: ['customer', 'vendor'],
			address_label: ['home', 'work', 'other'],
			order_actor: ['system', 'buyer', 'seller', 'admin'],
			order_status: [
				'placed',
				'confirmed',
				'packed',
				'shipped',
				'out_for_delivery',
				'delivered',
				'cancelled',
				'delivery_failed',
				'returned',
			],
			product_condition: ['new', 'open_box', 'refurbished', 'used'],
			product_status: ['draft', 'pending_review', 'active', 'rejected', 'archived'],
			pta_status: ['approved', 'not_required', 'non_pta'],
			spec_data_type: ['text', 'number', 'boolean'],
			stock_availability: ['in_stock', 'low_stock', 'out_of_stock'],
			store_status: ['pending', 'active', 'suspended', 'closed'],
			warranty_type: ['brand_official', 'seller', 'international', 'none'],
		},
	},
} as const
