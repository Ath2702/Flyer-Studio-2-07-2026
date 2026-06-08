"use client"

import { Button } from "@/components/ui/button"
import type { Flyer } from "@/lib/types"

interface ColorCustomizerProps {
  flyer: Flyer
  onChange: (flyer: Flyer) => void
}

const defaultColors = {
  primary_color: "#E11D2A",
  accent_color: "#FFD700",
  header_background_color: "#E11D2A",
}

function clampChannel(value: number) {
  return Math.max(0, Math.min(255, Math.round(value)))
}

function componentToHex(value: number) {
  return clampChannel(value).toString(16).padStart(2, "0")
}

function hslToHex(hue: number, saturation: number, lightness: number) {
  const s = saturation / 100
  const l = lightness / 100
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = l - c / 2
  const [r, g, b] =
    hue < 60
      ? [c, x, 0]
      : hue < 120
        ? [x, c, 0]
        : hue < 180
          ? [0, c, x]
          : hue < 240
            ? [0, x, c]
            : hue < 300
              ? [x, 0, c]
              : [c, 0, x]

  return `#${componentToHex((r + m) * 255)}${componentToHex((g + m) * 255)}${componentToHex((b + m) * 255)}`.toUpperCase()
}

function hexToHsl(hex: string) {
  const normalized = hex.replace("#", "")
  const numeric = Number.parseInt(normalized.length === 3 ? normalized.split("").map((char) => char + char).join("") : normalized, 16)
  const r = ((numeric >> 16) & 255) / 255
  const g = ((numeric >> 8) & 255) / 255
  const b = (numeric & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2

  if (max === min) {
    return { hue: 0, saturation: 0, lightness: lightness * 100 }
  }

  const delta = max - min
  const saturation = delta / (1 - Math.abs(2 * lightness - 1))
  const hue =
    max === r
      ? 60 * (((g - b) / delta) % 6)
      : max === g
        ? 60 * ((b - r) / delta + 2)
        : 60 * ((r - g) / delta + 4)

  return {
    hue: Math.round((hue + 360) % 360),
    saturation: saturation * 100,
    lightness: lightness * 100,
  }
}

function shiftHue(hex: string, hue: number) {
  const current = hexToHsl(hex)
  return hslToHex(hue, current.saturation || 84, current.lightness || 51)
}

export function ColorCustomizer({ flyer, onChange }: ColorCustomizerProps) {
  function updateColor(key: "primary_color" | "accent_color", value: string) {
    onChange({
      ...flyer,
      [key]: value,
      header_background_color: key === "primary_color" ? value : flyer.header_background_color,
    })
  }

  return (
    <div className="grid gap-4">
      <label className="grid gap-2 text-sm font-semibold">
        Primary
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={flyer.primary_color}
            onChange={(event) => updateColor("primary_color", event.target.value)}
            className="h-9 w-12 cursor-pointer rounded-[8px] border bg-background p-1"
          />
          <span className="font-mono text-xs text-muted-foreground">{flyer.primary_color}</span>
        </div>
        <input
          type="range"
          min={0}
          max={360}
          step={1}
          value={hexToHsl(flyer.primary_color).hue}
          aria-label="Primary hue"
          onChange={(event) => updateColor("primary_color", shiftHue(flyer.primary_color, Number(event.target.value)))}
          className="h-2 w-full cursor-pointer accent-primary"
        />
      </label>
      <label className="grid gap-2 text-sm font-semibold">
        Accent
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={flyer.accent_color}
            onChange={(event) => updateColor("accent_color", event.target.value)}
            className="h-9 w-12 cursor-pointer rounded-[8px] border bg-background p-1"
          />
          <span className="font-mono text-xs text-muted-foreground">{flyer.accent_color}</span>
        </div>
        <input
          type="range"
          min={0}
          max={360}
          step={1}
          value={hexToHsl(flyer.accent_color).hue}
          aria-label="Accent hue"
          onChange={(event) => updateColor("accent_color", shiftHue(flyer.accent_color, Number(event.target.value)))}
          className="h-2 w-full cursor-pointer accent-primary"
        />
      </label>
      <Button
        type="button"
        variant="link"
        className="h-auto justify-start p-0"
        onClick={() => onChange({ ...flyer, ...defaultColors })}
      >
        Reset brand colors
      </Button>
    </div>
  )
}
