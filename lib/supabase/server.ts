/* eslint-disable @typescript-eslint/no-unused-vars, @typescript-eslint/no-explicit-any */
import { cookies } from "next/headers"
import { createServerClient } from "@supabase/ssr"

import { assertDevPreviewDisabledInProduction } from "@/lib/server/env-guard"

const mockTemplates = [
  {
    slug: "cooking-oil-ghee-value-sale",
    name: "Cooking Oil & Ghee Value Sale",
    description: "Premium cooking oil and ghee deals.",
    is_active: true,
    is_published: true,
    product_slots: 6,
    category: "weekend-offer",
    campaign_type: "special-offer",
    primary_product_category: "cooking-oil-ghee",
    product_categories: ["cooking-oil-ghee"],
    tags: ["oil", "ghee"],
    badges: ["new"],
    hero_image_url: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=640",
    preview_image_url: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=640",
    color_palette: { primary: "#B71C1C", accent: "#FFB300" },
    hero_mode: "editable_overlay",
    show_headline_overlay: true,
    show_subheadline_overlay: true,
    show_date_badge: true
  },
  {
    slug: "weekend-big-deals",
    name: "Weekend Big Deals",
    description: "Weekend savings flyer.",
    is_active: true,
    is_published: true,
    product_slots: 6,
    category: "weekend-offer",
    campaign_type: "weekend-offer",
    primary_product_category: "general-grocery",
    product_categories: ["general-grocery", "staples"],
    tags: ["weekend"],
    badges: ["new"],
    hero_image_url: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=640",
    preview_image_url: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=640",
    color_palette: { primary: "#B71C1C", accent: "#FFB300" },
    hero_mode: "editable_overlay",
    show_headline_overlay: true,
    show_subheadline_overlay: true,
    show_date_badge: true
  }
];

const mockStore = {
  id: "mock-store-id",
  name: "E2E Fresh Mart",
  name_mr: "ई2ई फ्रेश मार्ट",
  tagline: "Daily deals, clearly made",
  tagline_mr: "दररोज ताज्या ऑफर्स",
  logo_url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  brand_primary_color: "#0f766e",
  brand_accent_color: "#f97316",
  whatsapp_number: "+91 9876543210",
  address: "18 Market Road, Pune",
  address_mr: "१८ मार्केट रोड, पुणे",
  currency: "INR",
  price_code: "MRP",
  default_paper_size: "A4",
  default_language: "en"
};

const mockSupabase = {
  auth: {
    signInWithPassword: async ({ email }: { email: string }) => {
      return { data: { user: { id: "mock-user-id", email }, session: { access_token: "mock-token", user: { id: "mock-user-id", email } } }, error: null };
    },
    signUp: async ({ email }: { email: string }) => {
      return { data: { user: { id: "mock-user-id", email }, session: { access_token: "mock-token", user: { id: "mock-user-id", email } } }, error: null };
    },
    getSession: async () => {
      return { data: { session: { access_token: "mock-token", user: { id: "mock-user-id", email: "owner@example.com" } } }, error: null };
    },
    getUser: async () => {
      return { data: { user: { id: "mock-user-id", email: "owner@example.com" } }, error: null };
    },
    signOut: async () => {
      return { error: null };
    }
  },
  from: (table: string) => {
    const chain: any = {
      select: () => chain,
      insert: () => chain,
      update: () => chain,
      upsert: () => chain,
      delete: () => chain,
      eq: () => chain,
      order: () => chain,
      limit: () => chain,
      single: () => {
        if (table === "stores") return Promise.resolve({ data: mockStore, error: null });
        if (table === "baskets") return Promise.resolve({ data: { id: "mock-basket-id", store_id: mockStore.id, name: "Mock Basket", created_at: new Date().toISOString(), preview_image_url: null }, error: null });
        return Promise.resolve({ data: {}, error: null });
      },
      maybeSingle: () => {
        if (table === "stores") return Promise.resolve({ data: mockStore, error: null });
        return Promise.resolve({ data: null, error: null });
      },
      then: (resolve: any) => resolve({ data: table === "templates" ? mockTemplates : [], error: null }),
    };
    return chain;
  },
  rpc: async (functionName: string, args?: any) => {
    if (functionName === "search_product_images") {
      return { data: [], error: null };
    }
    if (functionName === "image_bank_facets") {
      return { data: [{ categories: [], brands: [], total: 0 }], error: null };
    }
    return { data: null, error: { message: "Mock RPC not implemented" } };
  }
};

export async function getServerSupabase() {
  // Fail closed: the dev-preview auth bypass must never reach a production build.
  assertDevPreviewDisabledInProduction()

  if (process.env.NEXT_PUBLIC_DEV_PREVIEW === "1") {
    return mockSupabase as any
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    return null
  }

  const cookieStore = await cookies()

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
        } catch {
          // Server Components cannot always write cookies; Route Handlers and Server Actions can.
        }
      },
    },
  })
}
