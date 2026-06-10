"use client"

import { cn } from "@/lib/utils"

type LogoBadgeSize = "small" | "medium" | "large"
type LogoBadgeVariant = "hero" | "footer"

type LogoSizeSpec = {
  maxHeight: string
  maxWidth: string
  textClassName: string
}

interface LogoBadgeProps {
  logo_url?: string | null
  alt?: string
  size?: LogoBadgeSize
  variant?: LogoBadgeVariant
  show_placeholder?: boolean
  export_mode?: boolean
  testId?: string
}

export function resolveLogoUrl({
  overrideLogoUrl,
  profileLogoUrl,
}: {
  overrideLogoUrl?: string | null
  profileLogoUrl?: string | null
}) {
  const override = overrideLogoUrl?.trim()
  if (override) return override

  const profile = profileLogoUrl?.trim()
  return profile || null
}

const heroSizeSpecs: Record<LogoBadgeSize, LogoSizeSpec> = {
  small: { maxHeight: "48px", maxWidth: "92px", textClassName: "text-xs" },
  medium: { maxHeight: "60px", maxWidth: "124px", textClassName: "text-sm" },
  large: { maxHeight: "76px", maxWidth: "160px", textClassName: "text-base" },
}

const footerSizeSpecs: Record<LogoBadgeSize, LogoSizeSpec> = {
  small: { maxHeight: "44px", maxWidth: "76px", textClassName: "text-xs" },
  medium: { maxHeight: "56px", maxWidth: "96px", textClassName: "text-sm" },
  large: { maxHeight: "68px", maxWidth: "124px", textClassName: "text-sm" },
}

export function LogoBadge({
  logo_url,
  alt = "Store logo",
  size = "medium",
  variant = "hero",
  show_placeholder = false,
  export_mode = false,
  testId = "logo-badge",
}: LogoBadgeProps) {
  const logoUrl = logo_url?.trim()
  const sizeSpec = variant === "hero" ? heroSizeSpecs[size] : footerSizeSpecs[size]

  if (!logoUrl && export_mode && !show_placeholder) {
    return null
  }

  return (
    <div
      data-testid={testId}
      data-logo-variant={variant}
      data-logo-size={size}
      style={{
        background: "transparent",
        borderRadius: 0,
        boxShadow: "none",
        margin: 0,
        maxHeight: sizeSpec.maxHeight,
        maxWidth: sizeSpec.maxWidth,
        padding: 0,
      }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-visible bg-transparent text-center font-black text-slate-500",
        sizeSpec.textClassName,
        !logoUrl && "empty-logo-placeholder outline outline-1 outline-dashed outline-slate-300/70"
      )}
    >
      {logoUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={logoUrl}
          alt={alt}
          className="block h-auto w-auto max-h-full max-w-full object-contain"
          style={{
            background: "transparent",
            maxHeight: sizeSpec.maxHeight,
            maxWidth: sizeSpec.maxWidth,
          }}
          decoding="async"
          loading={variant === "hero" ? "eager" : "lazy"}
        />
      ) : (
        <span className="leading-none">Logo</span>
      )}
    </div>
  )
}
