import type { MetadataRoute } from "next"

import { APP_BRAND } from "@/lib/brand"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_BRAND.name,
    short_name: APP_BRAND.shortName,
    description: APP_BRAND.description,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: APP_BRAND.themeColor,
    icons: [{ src: APP_BRAND.logoMarkSrc, sizes: "any", type: "image/png" }],
  }
}
