export const MAX_BASKETS_PER_STORE = 20
export const MAX_ITEMS_PER_BASKET = 15

export interface BasketItemInput {
  position?: number
  product_name: string
  price?: number | null
  mrp?: number | null
  unit?: string | null
  image_url?: string | null
  image_bank_id?: string | null
  brand?: string | null
  category?: string | null
  thumb_url?: string | null
  source?: string | null
  needs_details?: boolean | null
}

export interface BasketItem {
  id: string
  basket_id: string
  position: number
  product_name: string
  price: number | null
  mrp: number | null
  unit: string | null
  image_url: string | null
  image_bank_id: string | null
  brand?: string | null
  category?: string | null
  thumb_url?: string | null
  source?: string | null
  needs_details?: boolean | null
}

export interface Basket {
  id: string
  store_id: string
  name: string
  created_at: string
  preview_image_url: string | null
}

export interface BasketSummary extends Basket {
  item_count: number
  item_image_urls: string[]
}

export interface BasketWithItems extends Basket {
  items: BasketItem[]
}
