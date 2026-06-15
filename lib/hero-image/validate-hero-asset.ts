import type { HeroRenderMode } from "@/lib/types"

export type HeroAssetValidationSeverity = "ok" | "warning" | "error"

export type HeroAssetValidationInput = {
  width: number
  height: number
  fileSizeBytes?: number
  mode?: HeroRenderMode | string | null
}

export type HeroAssetValidationResult = {
  ok: boolean
  severity: HeroAssetValidationSeverity
  aspectRatio: number
  message: string
  recommendations: string[]
}

const MIN_RATIO = 1.7
const MAX_RATIO = 1.85
const MIN_WIDTH = 1920
const MIN_HEIGHT = 1080
const HARD_MIN_WIDTH = 1200
const HARD_MIN_HEIGHT = 675

const STANDARD_RECOMMENDATIONS = [
  "Use a 16:9 landscape hero image.",
  "Recommended hero size: 3660 x 2060 or 3840 x 2160.",
  "Minimum hero source: 1920 x 1080.",
  "Keep important title/text inside the center-safe area with enough top/bottom margin.",
]

function baseResult(
  input: HeroAssetValidationInput,
  severity: HeroAssetValidationSeverity,
  message: string,
  recommendations = STANDARD_RECOMMENDATIONS
): HeroAssetValidationResult {
  const aspectRatio = input.height > 0 ? input.width / input.height : 0
  return {
    ok: severity !== "error",
    severity,
    aspectRatio,
    message,
    recommendations,
  }
}

function isNearFourByThree(aspectRatio: number) {
  return aspectRatio >= 1.25 && aspectRatio <= 1.42
}

export function validateHeroAsset(input: HeroAssetValidationInput): HeroAssetValidationResult {
  const width = Number(input.width)
  const height = Number(input.height)
  const aspectRatio = height > 0 ? width / height : 0
  const isDesignedHero = input.mode === "designed_image" || input.mode == null

  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return baseResult(input, "error", "Hero image dimensions could not be read. Use a 16:9 landscape image.")
  }

  if (height >= width) {
    const shape = width === height ? "square" : "portrait"
    return baseResult(input, "error", `Hero image is ${shape}. Use 16:9 landscape to avoid cropping.`)
  }

  if (width < HARD_MIN_WIDTH || height < HARD_MIN_HEIGHT) {
    return baseResult(input, "error", "Hero image is too small. Use 16:9 landscape at 1920 x 1080 or larger.")
  }

  if (isDesignedHero && isNearFourByThree(aspectRatio)) {
    return baseResult(input, "error", "Hero image is 4:3. Use 16:9 landscape to avoid cropping.")
  }

  if (aspectRatio < MIN_RATIO || aspectRatio > MAX_RATIO) {
    return baseResult(input, "warning", "Hero image is not 16:9. This image may crop important text in the flyer hero area.")
  }

  if (width < MIN_WIDTH || height < MIN_HEIGHT) {
    return baseResult(input, "warning", "Hero image is below 1920 x 1080. It may look soft in print/export.")
  }

  return baseResult(input, "ok", "Hero image matches the 16:9 landscape standard.")
}
