import type { FlyerZones, PaperSize, ProductState } from "@/lib/types"

export interface FlyerTemplateProps {
  store: {
    name: string
    tagline?: string
    logo_url?: string | null
    logo_alignment: "left" | "center" | "right"
    logo_size: "small" | "medium" | "large"
    show_logo: boolean
    address?: string | null
    whatsapp_number?: string | null
    phone?: string | null
    email?: string | null
    city?: string | null
    pincode?: string | null
    price_code?: string | null
    disclaimer?: string | null
  }
  productStates: ProductState[]
  flyer: {
    template_slug: string
    title: string
    valid_from: string
    valid_to: string
    paper_size: PaperSize
    primary_color: string
    accent_color: string
    price_text_color: string
    mrp_text_color: string
    price_container_hue: number
    mrp_container_hue: number
    pricing_container_size_pct: number
    product_name_font_size_pct: number
    show_date_container: boolean
    header_background_color?: string | null
    header_image_url?: string | null
    terms_background_color: string
    editable_text_overrides: Record<string, string>
    zones?: FlyerZones | null
  }
  zones?: FlyerZones | null
  currency: string
  gridEditMode?: boolean
  onTextEdit?: (regionId: string, value: string) => void
  onProductCardAction?: (productId: string, action: "edit" | "swap" | "colors" | "remove") => void
}
