import type { DateContainerSettings } from "@/lib/types"

export const DEFAULT_DATE_CONTAINER_SETTINGS: DateContainerSettings = {
  enabled: false,
  text: "",
  position: "bottom-center",
  background_color: "#FFD700",
  text_color: "#111827",
  radius: 999,
  opacity: 1,
  font_size: 14,
}

export function normalizeDateContainerSettings(
  settings: Partial<DateContainerSettings> | null | undefined,
  fallback?: {
    show_date_badge?: boolean
    dateBadgeVisible?: boolean
    offerDate?: string
    dateBadgeColor?: string
  }
): DateContainerSettings {
  const enabled = settings?.enabled ?? fallback?.show_date_badge ?? fallback?.dateBadgeVisible ?? DEFAULT_DATE_CONTAINER_SETTINGS.enabled

  return {
    ...DEFAULT_DATE_CONTAINER_SETTINGS,
    ...settings,
    enabled,
    text: settings?.text ?? fallback?.offerDate ?? DEFAULT_DATE_CONTAINER_SETTINGS.text,
    background_color: settings?.background_color ?? fallback?.dateBadgeColor ?? DEFAULT_DATE_CONTAINER_SETTINGS.background_color,
  }
}
