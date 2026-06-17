"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ArrowRight, CheckCircle2, Loader2, Lock, RefreshCw, Sparkles, Trash2 } from "lucide-react"

import { AILabCreditBadge } from "@/components/ai-lab/AILabCreditBadge"
import { BasketSelector } from "@/components/ai-lab/BasketSelector"
import { LanguagePicker } from "@/components/ai-lab/LanguagePicker"
import { Button } from "@/components/ui/button"
import { assembleAIFlyer, aiLabBasketItemToProduct } from "@/lib/ai-lab/assemble-flyer"
import { canGenerate, consumeGeneration } from "@/lib/ai-lab/credits"
import {
  deleteGeneratedHeroPayload,
  markGeneratedHeroUsed,
  readGeneratedHeroHistory,
  readGeneratedHeroPayload,
  removeGeneratedHeroHistoryItem,
  upsertGeneratedHeroHistoryItem,
  writeGeneratedHeroPayload,
  type GeneratedHeroHistoryItem,
  type GeneratedHeroPayload,
} from "@/lib/ai-lab/hero-history"
import { AI_LAB_LOCAL_BASKET_DRAFT_ID, getLocalBasketDraftWithItems } from "@/lib/ai-lab/local-basket"
import { HERO_CATEGORY_CHIP_OPTIONS, type HeroLockCategory } from "@/lib/ai-lab/hero-category-rules"
import {
  getCuratedHeroById,
  matchCuratedHeroes,
  type CuratedHero,
} from "@/lib/ai-lab/curated-heroes"
import {
  AI_LAB_HERO_STYLE_OPTIONS,
  AI_LAB_TEXT_STYLE_OPTIONS,
  AI_LAB_VIBE_OPTIONS,
  buildContextualImproveChips,
  defaultImageDirection,
  deriveBasketLockCategory,
} from "@/lib/ai-lab/prompt-builder"
import { createHeroThumbnail, persistAILabLocalDraft, writeAILabStudioHandoff } from "@/lib/ai-lab/studio-handoff"
import type { AILabGenerationResult, AILabImageDirection, AILabInputs, AILabRegenerateReason, AILabSession } from "@/lib/ai-lab/types"
import type { BasketSummary, BasketWithItems } from "@/lib/baskets"
import { useAILabEntitlement } from "@/lib/billing/entitlements"
import { getStoreProfile, useStoreProfile } from "@/lib/store-profile"

const SESSIONS_KEY = "alphenta_ai_lab_sessions_v1"
const AI_IMAGE_GENERATION_ERROR = "AI image could not be generated. Try again or uncheck premium image."
const HERO_IMAGE_LOAD_ERROR = "Hero image could not be loaded. Generate again or select another saved image."
const COOK_PROGRESS_STEPS = [
  "Preparing your flyer...",
  "Adding products...",
  "Applying hero image...",
  "Matching grid colors...",
  "Opening editor...",
]
const COOK_INTO_ALPHENTA_STUDIO_LABEL = ["Cook into", ["Alphenta", "Flyer", "Studio"].join(" ")].join(" ")
const CLEAN_REGENERATE_ACTIONS = [
  "Use basket products more strictly",
  "No brand logos",
  "Products only",
  "Less clutter",
  "Match Indian supermarket style",
  "Use reference style",
  "Remove unrelated products",
  "Make title safer",
] as const

const COPY = {
  en: {
    title: "AI Lab",
    subtitle: "Pick your basket and language. AI does the rest.",
    stepBasket: "Step 1: Pick your basket",
    stepLanguage: "Step 2: Choose language for your flyer",
    stepPrompt: "Step 3: Describe your flyer",
    promptLabel: "What is this flyer for?",
    promptPlaceholder: "e.g. Weekend Sale, Diwali Offer, Monsoon Deals",
    promptHelper: "Type an occasion to steer the design. Required if you turn on the AI image.",
    aiImageLabel: "Generate custom AI hero image (Beta)",
    aiImageHelper: "Best for experimentation. Curated heroes are more reliable for production flyers.",
    aiImageOn: "AI will create a custom background from your description",
    aiImageOff: "Using your selected curated hero",
    promptRequired: "Please describe your flyer so the AI knows what background to create.",
    curatedHeading: "Recommended heroes",
    curatedSub: "Matched to your basket. We auto-pick the best — switch any time.",
    curatedFallbackMsg: "Using best available hero. You can generate a custom AI hero if needed.",
    curatedEmpty: "Pick a basket to see curated hero options.",
    recommendedBadge: "Recommended",
    generatedImagesHeading: "Generated Images",
    generate: "Generate Preview",
    helper: "Preview the hero first, then use it in Flyer Studio.",
    lockedTitle: "AI Lab is included with Pro",
    lockedBody: "Upgrade to Pro to generate ready-to-edit flyers from your saved baskets.",
    noBasket: "Choose a basket first.",
    noCredits: "You have used today's AI Lab flyers. It resets at midnight.",
    retry: "Retry",
    error: "Something went wrong while creating your flyer. Please try again.",
    loading: ["Designing your flyer...", "Picking the best colors...", "Writing your offer headline...", "Almost ready!"],
  },
  hi: {
    title: "AI Lab",
    subtitle: "बास्केट और भाषा चुनें। बाकी AI कर देगा।",
    stepBasket: "स्टेप 1: अपनी बास्केट चुनें",
    stepLanguage: "स्टेप 2: फ्लायर की भाषा चुनें",
    stepPrompt: "स्टेप 3: अपना फ्लायर बताएं",
    promptLabel: "यह फ्लायर किसके लिए है?",
    promptPlaceholder: "जैसे वीकेंड सेल, दिवाली ऑफर, मानसून डील",
    promptHelper: "डिज़ाइन के लिए कोई मौका टाइप करें। AI इमेज ऑन करने पर ज़रूरी है।",
    aiImageLabel: "कस्टम AI हीरो इमेज बनाएं (बीटा)",
    aiImageHelper: "प्रयोग के लिए बेहतर। प्रोडक्शन फ्लायर के लिए क्यूरेटेड हीरो ज़्यादा भरोसेमंद हैं।",
    aiImageOn: "AI आपके विवरण से एक कस्टम बैकग्राउंड बनाएगा",
    aiImageOff: "आपका चुना हुआ क्यूरेटेड हीरो इस्तेमाल हो रहा है",
    promptRequired: "कृपया अपना फ्लायर बताएं ताकि AI को पता चले कि कौन सा बैकग्राउंड बनाना है।",
    curatedHeading: "सुझाए गए हीरो",
    curatedSub: "आपकी बास्केट से मैच किए गए। सबसे अच्छा अपने आप चुना — कभी भी बदलें।",
    curatedFallbackMsg: "सबसे अच्छा उपलब्ध हीरो इस्तेमाल हो रहा है। ज़रूरत हो तो कस्टम AI हीरो बना सकते हैं।",
    curatedEmpty: "क्यूरेटेड हीरो विकल्प देखने के लिए बास्केट चुनें।",
    recommendedBadge: "सुझाया गया",
    generatedImagesHeading: "जनरेट की गई इमेज",
    generate: "मेरा फ्लायर बनाएं",
    helper: "AI आज के लिए सबसे अच्छा डिजाइन चुनता है - करीब 15 सेकंड",
    lockedTitle: "AI Lab Pro प्लान में शामिल है",
    lockedBody: "अपनी सेव की हुई बास्केट से रेडी-टू-एडिट फ्लायर बनाने के लिए Pro इस्तेमाल करें।",
    noBasket: "पहले एक बास्केट चुनें।",
    noCredits: "आज के AI Lab फ्लायर खत्म हो गए हैं। आधी रात को रीसेट होगा।",
    retry: "फिर से कोशिश करें",
    error: "फ्लायर बनाते समय कुछ गड़बड़ हुई। कृपया फिर कोशिश करें।",
    loading: ["आपका फ्लायर बना रहे हैं...", "सबसे अच्छे रंग चुन रहे हैं...", "ऑफर हेडलाइन लिख रहे हैं...", "बस थोड़ी देर!"],
  },
  mr: {
    title: "AI Lab",
    subtitle: "बास्केट आणि भाषा निवडा. बाकी AI करेल.",
    stepBasket: "स्टेप 1: तुमची बास्केट निवडा",
    stepLanguage: "स्टेप 2: फ्लायरची भाषा निवडा",
    stepPrompt: "स्टेप 3: तुमचा फ्लायर सांगा",
    promptLabel: "हा फ्लायर कशासाठी आहे?",
    promptPlaceholder: "उदा. वीकेंड सेल, दिवाळी ऑफर, मान्सून डील",
    promptHelper: "डिझाइनसाठी एखादा प्रसंग टाइप करा. AI इमेज चालू केल्यास आवश्यक.",
    aiImageLabel: "कस्टम AI हीरो इमेज तयार करा (बीटा)",
    aiImageHelper: "प्रयोगासाठी उत्तम. प्रोडक्शन फ्लायरसाठी क्युरेटेड हीरो अधिक विश्वासार्ह आहेत.",
    aiImageOn: "AI तुमच्या वर्णनातून कस्टम बॅकग्राउंड तयार करेल",
    aiImageOff: "तुम्ही निवडलेला क्युरेटेड हीरो वापरला जात आहे",
    promptRequired: "कृपया तुमचा फ्लायर सांगा म्हणजे AI ला कोणते बॅकग्राउंड तयार करायचे ते कळेल.",
    curatedHeading: "शिफारस केलेले हीरो",
    curatedSub: "तुमच्या बास्केटशी जुळवले. सर्वोत्तम आपोआप निवडले — कधीही बदला.",
    curatedFallbackMsg: "उपलब्ध सर्वोत्तम हीरो वापरला जात आहे. गरज असल्यास कस्टम AI हीरो तयार करू शकता.",
    curatedEmpty: "क्युरेटेड हीरो पर्याय पाहण्यासाठी बास्केट निवडा.",
    recommendedBadge: "शिफारस",
    generatedImagesHeading: "तयार केलेल्या इमेज",
    generate: "माझा फ्लायर तयार करा",
    helper: "AI आजसाठी सर्वोत्तम डिजाइन निवडतो - साधारण 15 सेकंद",
    lockedTitle: "AI Lab Pro प्लानमध्ये आहे",
    lockedBody: "सेव्ह केलेल्या बास्केटमधून एडिट करण्यास तयार फ्लायर तयार करण्यासाठी Pro वापरा.",
    noBasket: "प्रथम एक बास्केट निवडा.",
    noCredits: "आजचे AI Lab फ्लायर्स संपले आहेत. मध्यरात्री रीसेट होईल.",
    retry: "पुन्हा प्रयत्न करा",
    error: "फ्लायर तयार करताना काहीतरी चुकले. पुन्हा प्रयत्न करा.",
    loading: ["तुमचा फ्लायर बनवत आहोत...", "सर्वोत्तम रंग निवडत आहोत...", "ऑफर हेडलाइन लिहित आहोत...", "जवळजवळ तयार!"],
  },
} as const

function logImageDiagnostic(event: string, data: Record<string, unknown>) {
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEV_PREVIEW === "1") {
    console.info(`[AI Lab image] ${event}`, data)
  }
}

function imagePresence(url: string | null | undefined) {
  if (!url) return { generatedImagePresent: false, generatedImageKind: null }
  return {
    generatedImagePresent: true,
    generatedImageKind: url.startsWith("data:") ? "data-url" : "url",
  }
}

function randomId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function saveSession(session: AILabSession, heroPreviewUrl?: string | null) {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY)
    const sessions = raw ? JSON.parse(raw) as AILabSession[] : []
    const storedHeroUrl =
      heroPreviewUrl ??
      (session.result.hero_image_url.length < 500_000 ? session.result.hero_image_url : "")
    const storedSession: AILabSession = {
      ...session,
      result: {
        ...session.result,
        hero_image_url: storedHeroUrl,
      },
    }
    localStorage.setItem(SESSIONS_KEY, JSON.stringify([storedSession, ...sessions.filter((item) => item.id !== session.id)].slice(0, 10)))
  } catch {
    // Local history is best-effort. The full Studio handoff is stored in IndexedDB.
  }
}

type ImageGenerationStatus = "idle" | "generating" | "generated" | "failed"
type HeroPreviewImageStatus = "idle" | "loading" | "loaded" | "failed"
type FinalAssemblyStatus = "idle" | "assembling" | "ready" | "failed"

type AILabPreviewState = {
  inputs: AILabInputs
  result: AILabGenerationResult
  fullBasket: BasketWithItems
  generatedHeroPrompt?: string
  premiumHeroImage: boolean
  regenerateReason?: AILabRegenerateReason
}

type GeneratePreviewOptions = {
  promptOverride?: string
  fullBasketOverride?: BasketWithItems
  inputsOverride?: AILabInputs
  aiImageOverride?: boolean
  imageDirectionOverride?: AILabImageDirection
  regenerateReasonOverride?: AILabRegenerateReason
}

function basketSummaryFromFullBasket(fullBasket: BasketWithItems): BasketSummary {
  const itemImageUrls = fullBasket.items
    .map((item) => item.image_url)
    .filter((url): url is string => Boolean(url))
  return {
    id: fullBasket.id,
    store_id: fullBasket.store_id,
    name: fullBasket.name,
    created_at: fullBasket.created_at,
    preview_image_url: fullBasket.preview_image_url,
    item_count: fullBasket.items.length,
    item_image_urls: itemImageUrls,
  }
}

function languageLabel(language: string) {
  if (language === "hi") return "Hindi"
  if (language === "mr") return "Marathi"
  return "English"
}

function displayTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
}

function historyPromptText(prompt: string, fallback: string) {
  const trimmed = prompt.trim()
  return trimmed || fallback || "AI hero image"
}

function validHeroImageUrl(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

export default function AILabPage() {
  const router = useRouter()
  const entitlement = useAILabEntitlement()
  const store = useStoreProfile()
  const [language, setLanguage] = useState<string>(store.default_language ?? "en")
  const [basket, setBasket] = useState<BasketSummary | null>(null)
  const [promptHint, setPromptHint] = useState("")
  // Curated-hero-first: live AI image generation is an opt-in beta, OFF by default.
  const [aiImage, setAiImage] = useState(false)
  const [basketCategory, setBasketCategory] = useState<HeroLockCategory | null>(null)
  const [curatedHeroes, setCuratedHeroes] = useState<CuratedHero[]>([])
  const [curatedFallback, setCuratedFallback] = useState(false)
  const [selectedCuratedHeroId, setSelectedCuratedHeroId] = useState<string | null>(null)
  const [imageDirection, setImageDirection] = useState<AILabImageDirection>(() =>
    defaultImageDirection({ language: store.default_language ?? "en" })
  )
  const [directionTouched, setDirectionTouched] = useState(false)
  const [preview, setPreview] = useState<AILabPreviewState | null>(null)
  const [heroHistory, setHeroHistory] = useState<AILabPreviewState[]>([])
  const [generatedHeroes, setGeneratedHeroes] = useState<GeneratedHeroHistoryItem[]>([])
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null)
  const [imageGenerationStatus, setImageGenerationStatus] = useState<ImageGenerationStatus>("idle")
  const [heroPreviewImageStatus, setHeroPreviewImageStatus] = useState<HeroPreviewImageStatus>("idle")
  const [acceptedHeroImage, setAcceptedHeroImage] = useState(false)
  const [finalAssemblyStatus, setFinalAssemblyStatus] = useState<FinalAssemblyStatus>("idle")
  const [error, setError] = useState<string | null>(null)
  const [loadingIndex, setLoadingIndex] = useState(0)
  const [generationStartedAt, setGenerationStartedAt] = useState<number | null>(null)
  const [generationElapsedSeconds, setGenerationElapsedSeconds] = useState(0)
  const [cookProgressIndex, setCookProgressIndex] = useState(0)
  const handoffInFlightRef = useRef(false)
  const text = COPY[language as keyof typeof COPY] ?? COPY.en
  const countryCode = store.country_code || "IN"
  const loading = imageGenerationStatus === "generating"
  // The basket is authoritative for category; an explicit chip override wins over
  // the auto-detected basket category. The user prompt never changes this.
  const effectiveCategory: HeroLockCategory = imageDirection.category_lock ?? basketCategory ?? "MIXED_SUPERMARKET"
  const selectedCuratedHero = getCuratedHeroById(selectedCuratedHeroId)

  useEffect(() => {
    setLanguage((current) => current || store.default_language || "en")
  }, [store.default_language])

  useEffect(() => {
    if (directionTouched) return
    setImageDirection(defaultImageDirection({
      language,
      promptHint,
      basketName: basket?.name,
    }))
  }, [basket?.name, directionTouched, language, promptHint])

  useEffect(() => {
    setGeneratedHeroes(readGeneratedHeroHistory())
  }, [])

  // Auto-detect the basket's dominant supermarket category so the category chip
  // and curated heroes default correctly (e.g. a personal-care basket -> Personal
  // Care, not Daily Staples). Derived from the basket name on selection (no extra
  // fetch); the full product list refines this at generate time.
  useEffect(() => {
    if (!basket) {
      setBasketCategory(null)
      setCuratedHeroes([])
      setCuratedFallback(false)
      setSelectedCuratedHeroId(null)
      return
    }
    // The local basket draft has its products available synchronously, so derive
    // from the full product list immediately. Saved baskets derive from the name
    // here and are refined from products at generate time.
    if (basket.id === AI_LAB_LOCAL_BASKET_DRAFT_ID) {
      const localBasket = getLocalBasketDraftWithItems()
      setBasketCategory(deriveBasketLockCategory(localBasket ?? { name: basket.name }))
    } else {
      setBasketCategory(deriveBasketLockCategory({ name: basket.name }))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basket?.id])

  // Match curated heroes to the effective category + occasion/theme from the
  // prompt. Category is authoritative; the prompt only re-ranks within it. We
  // auto-select the recommended hero but keep the user's pick if it survives.
  useEffect(() => {
    if (!basket) return
    const { heroes, recommended, usedFallback } = matchCuratedHeroes({
      category: effectiveCategory,
      promptHint,
      language,
    })
    setCuratedHeroes(heroes)
    setCuratedFallback(usedFallback)
    setSelectedCuratedHeroId((current) =>
      current && heroes.some((hero) => hero.id === current) ? current : recommended?.id ?? null
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basket?.id, effectiveCategory, promptHint, language])

  useEffect(() => {
    if (!loading) return
    const interval = window.setInterval(() => {
      setLoadingIndex((current) => (current + 1) % text.loading.length)
    }, 2200)
    return () => window.clearInterval(interval)
  }, [loading, text.loading.length])

  useEffect(() => {
    if (!loading || generationStartedAt === null) return
    setGenerationElapsedSeconds(Math.floor((Date.now() - generationStartedAt) / 1000))
    const interval = window.setInterval(() => {
      setGenerationElapsedSeconds(Math.floor((Date.now() - generationStartedAt) / 1000))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [generationStartedAt, loading])

  useEffect(() => {
    if (finalAssemblyStatus !== "assembling") {
      setCookProgressIndex(0)
      return
    }
    setCookProgressIndex(0)
    const interval = window.setInterval(() => {
      setCookProgressIndex((current) => Math.min(current + 1, COOK_PROGRESS_STEPS.length - 1))
    }, 700)
    return () => window.clearInterval(interval)
  }, [finalAssemblyStatus])

  const ctaDisabled = useMemo(() => loading || !basket || entitlement.generationsRemaining <= 0, [basket, entitlement.generationsRemaining, loading])
  const generatedHeroImageUrl = validHeroImageUrl(preview?.result.hero_image_url)
  const premiumHeroImageUrl = aiImage && preview?.premiumHeroImage ? generatedHeroImageUrl : null
  const heroImageLoadFailed = Boolean(aiImage && premiumHeroImageUrl && heroPreviewImageStatus === "failed")
  const previewImageUrl = heroImageLoadFailed ? null : premiumHeroImageUrl
  // Curated (non-AI) preview: show the selected curated hero even before the user
  // clicks Generate, then the assembled preview image once generated.
  const curatedPreviewUrl = !aiImage
    ? validHeroImageUrl(preview?.result.hero_image_url) ?? selectedCuratedHero?.hero_image_url ?? null
    : null
  const hasGeneratedHeroImage = Boolean(premiumHeroImageUrl && !heroImageLoadFailed)
  const hasAcceptedValidPremiumHero = Boolean(
    aiImage &&
    acceptedHeroImage &&
    premiumHeroImageUrl &&
    heroPreviewImageStatus === "loaded"
  )
  const canShowCook = Boolean(preview && ((!aiImage && !preview.premiumHeroImage) || hasAcceptedValidPremiumHero))
  const hasMultipleHeroVersions = heroHistory.length > 1
  const generateButtonLabel = (() => {
    if (!aiImage) return loading ? "Generating Preview..." : text.generate
    if (loading) return "Generating Hero Image..."
    if (imageGenerationStatus === "failed" || heroImageLoadFailed) return "Generate Hero Image"
    return hasGeneratedHeroImage ? "Generate Another Version" : "Generate Hero Image"
  })()
  const contextualSuggestionChips = useMemo(() => buildContextualImproveChips({
    promptHint,
    basketName: preview?.fullBasket.name ?? basket?.name,
    productNames: preview?.fullBasket.items.map((item) => item.product_name) ?? [],
    heroStyle: imageDirection.heroStyle,
    vibe: imageDirection.vibe,
    textStyle: imageDirection.textStyle,
    language,
    offerHeadline: preview?.result.offer_headline,
  }), [basket?.name, imageDirection.heroStyle, imageDirection.textStyle, imageDirection.vibe, language, preview, promptHint])

  async function fetchBasket(summary: BasketSummary): Promise<BasketWithItems> {
    if (summary.id === AI_LAB_LOCAL_BASKET_DRAFT_ID) {
      const localBasket = getLocalBasketDraftWithItems()
      if (!localBasket) throw new Error("Local basket draft could not be loaded")
      return localBasket
    }

    const response = await fetch(`/api/baskets/${summary.id}`)
    if (!response.ok) throw new Error("Basket could not be loaded")
    const data = await response.json()
    return data.basket as BasketWithItems
  }

  function resetPreview() {
    setPreview(null)
    setAcceptedHeroImage(false)
    setFinalAssemblyStatus("idle")
    setImageGenerationStatus("idle")
    setHeroPreviewImageStatus("idle")
    setSelectedHistoryId(null)
    setGenerationStartedAt(null)
    setGenerationElapsedSeconds(0)
  }

  function handleBasketSelect(nextBasket: BasketSummary) {
    setBasket(nextBasket)
    setDirectionTouched(false)
    resetPreview()
    setError(null)
  }

  function handlePromptChange(value: string) {
    setPromptHint(value.slice(0, 200))
    setAcceptedHeroImage(false)
    setFinalAssemblyStatus("idle")
  }

  function handleImageToggle(checked: boolean) {
    setAiImage(checked)
    resetPreview()
    setError(null)
  }

  function switchToCuratedHero() {
    // Quality guard: never force a weak AI image on the user. Drop back to the
    // curated-hero path (selection is preserved) so Cook stays available.
    setAiImage(false)
    resetPreview()
    setError(null)
  }

  function selectCuratedHero(hero: CuratedHero) {
    setSelectedCuratedHeroId(hero.id)
    setError(null)
    // Switching curated hero is instant: if a curated (non-AI) preview already
    // exists, swap its background image + matching palette live so Cook stays ready.
    if (!aiImage) {
      setPreview((current) =>
        current && !current.premiumHeroImage
          ? {
              ...current,
              result: {
                ...current.result,
                hero_image_url: hero.hero_image_url,
                palette: hero.palette,
              },
            }
          : current
      )
    }
  }

  function applySuggestion(suggestion: string) {
    setPromptHint((current) => {
      const trimmed = current.trim()
      const next = trimmed ? `${trimmed}. ${suggestion}` : suggestion
      return next.slice(0, 200)
    })
    setAcceptedHeroImage(false)
    setFinalAssemblyStatus("idle")
  }

  function updateImageDirection(patch: Partial<AILabImageDirection>) {
    setDirectionTouched(true)
    setImageDirection((current) => defaultImageDirection({
      language,
      promptHint,
      basketName: basket?.name,
      imageDirection: {
        ...current,
        ...patch,
      },
    }))
    setAcceptedHeroImage(false)
    setFinalAssemblyStatus("idle")
  }

  function regenerateActionConfig(action: (typeof CLEAN_REGENERATE_ACTIONS)[number]): {
    prompt: string
    direction: Partial<AILabImageDirection>
    reason: AILabRegenerateReason
  } {
    switch (action) {
      case "Use basket products more strictly":
        return {
          prompt: "Only show visual cues from selected basket category and supporting categories. Do not introduce unrelated products.",
          direction: { heroStyle: "products-only" },
          reason: "basket_strict",
        }
      case "No brand logos":
        return {
          prompt: "No brand logos, no fake logos, no readable fake pack labels, no chain branding, no staff uniform marks, and no invented product labels.",
          direction: { heroStyle: "products-only" },
          reason: "no_brand_logos",
        }
      case "Products only":
        return {
          prompt: "Products only. Focus on category-appropriate generic product packs and silhouettes. No people, staff, uniforms, or faces.",
          direction: { heroStyle: "products-only" },
          reason: "products_only",
        }
      case "Less clutter":
        return {
          prompt: "Less clutter. Cleaner center-safe hero area with fewer duplicated packs and a more reusable header composition.",
          direction: {},
          reason: "less_clutter",
        }
      case "Match Indian supermarket style":
        return {
          prompt: "Use Indian supermarket/kirana/hypermarket promotional visual style, not global or foreign supermarket style.",
          direction: {},
          reason: "indian_market_style",
        }
      case "Use reference style":
        return {
          prompt: "Follow the Alphenta house style preset selected for this basket category without copying the reference image exactly.",
          direction: {},
          reason: "reference_style",
        }
      case "Remove unrelated products":
        return {
          prompt: "Remove unrelated products. Only selected basket category and supporting categories may appear.",
          direction: { heroStyle: "products-only" },
          reason: "basket_strict",
        }
      case "Make title safer":
      default:
        return {
          prompt: "Make title safer. Keep the headline/title area centered, readable, uncrowded, and inside the center-safe area. No tiny subtitles or random slogans.",
          direction: { textStyle: language === "hi" || language === "mr" ? "minimal-no-text" : imageDirection.textStyle },
          reason: "title_safe",
        }
    }
  }

  function applyRegenerateAction(action: (typeof CLEAN_REGENERATE_ACTIONS)[number]) {
    const config = regenerateActionConfig(action)
    const currentPrompt = promptHint.trim()
    const nextPrompt = (currentPrompt ? `${currentPrompt}. ${action}. ${config.prompt}` : `${action}. ${config.prompt}`).slice(0, 200)
    const nextDirection = defaultImageDirection({
      language,
      promptHint: nextPrompt,
      basketName: preview?.fullBasket.name ?? basket?.name,
      productNames: preview?.fullBasket.items.map((item) => item.product_name),
      imageDirection: {
        ...imageDirection,
        ...config.direction,
      },
    })
    setPromptHint(nextPrompt)
    setDirectionTouched(true)
    setImageDirection(nextDirection)
    setAcceptedHeroImage(false)
    setFinalAssemblyStatus("idle")
    void generatePreview({
      promptOverride: nextPrompt,
      fullBasketOverride: preview?.fullBasket,
      inputsOverride: preview?.inputs,
      aiImageOverride: true,
      imageDirectionOverride: nextDirection,
      regenerateReasonOverride: config.reason,
    })
  }

  async function persistGeneratedHero(previewState: AILabPreviewState, prompt: string) {
    const heroImageUrl = validHeroImageUrl(previewState.result.hero_image_url)
    if (!heroImageUrl) return

    const id = randomId()
    const thumbnailUrl = await createHeroThumbnail(heroImageUrl)
    const displayUrl =
      thumbnailUrl ??
      (heroImageUrl.length < 500_000 ? heroImageUrl : "")
    const payload: GeneratedHeroPayload = {
      inputs: previewState.inputs,
      result: previewState.result,
      fullBasket: previewState.fullBasket,
      generatedHeroPrompt: previewState.generatedHeroPrompt,
      regenerateReason: previewState.regenerateReason,
    }
    await writeGeneratedHeroPayload(id, payload)
    const next = upsertGeneratedHeroHistoryItem({
      id,
      prompt: historyPromptText(prompt, previewState.generatedHeroPrompt ?? previewState.result.offer_headline),
      language: previewState.inputs.language,
      image_url: displayUrl,
      palette_json: previewState.result.palette ?? null,
      regenerate_reason: previewState.regenerateReason,
      status: "generated",
      used_flyer_id: null,
      created_at: new Date().toISOString(),
    })
    setGeneratedHeroes(next)
    setSelectedHistoryId(id)
  }

  async function generatePreview(options: GeneratePreviewOptions = {}) {
    const effectivePrompt = (options.promptOverride ?? promptHint).trim()
    const effectiveAiImage = options.aiImageOverride ?? aiImage

    if (!basket && !options.fullBasketOverride) {
      setError(text.noBasket)
      return
    }
    if (!canGenerate()) {
      setError(text.noCredits)
      return
    }
    if (effectiveAiImage && !effectivePrompt) {
      setError(text.promptRequired)
      return
    }

    setImageGenerationStatus("generating")
    setError(null)
    setLoadingIndex(0)
    setGenerationStartedAt(Date.now())
    setGenerationElapsedSeconds(0)
    setAcceptedHeroImage(false)
    setFinalAssemblyStatus("idle")
    setSelectedHistoryId(null)
    logImageDiagnostic("image option checked", { imageOptionChecked: effectiveAiImage })

    try {
      const fullBasket = options.fullBasketOverride ?? await fetchBasket(basket!)
      const baseInputs: AILabInputs = options.inputsOverride ?? {
        basket_id: fullBasket.id,
        language,
        paper_size: store.default_paper_size ?? "A4",
      }
      const requestImageDirection = defaultImageDirection({
        language: baseInputs.language,
        promptHint: effectivePrompt,
        basketName: fullBasket.name,
        productNames: fullBasket.items.map((item) => item.product_name),
        imageDirection: options.imageDirectionOverride ?? baseInputs.image_direction ?? imageDirection,
      })
      const inputs: AILabInputs = {
        ...baseInputs,
        image_direction: requestImageDirection,
        ...(options.regenerateReasonOverride ? { regenerate_reason: options.regenerateReasonOverride } : {}),
      }
      // Always send the items we already have; the server prefers its own authenticated
      // copy for saved baskets but falls back to these so a valid basket never fails.
      const response = await fetch("/ai-lab/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          basketId: fullBasket.id,
          language: inputs.language,
          paperSize: inputs.paper_size,
          promptHint: effectivePrompt || undefined,
          generateImage: effectiveAiImage,
          imageDirection: requestImageDirection,
          regenerateReason: options.regenerateReasonOverride,
          items: fullBasket.items,
        }),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error ?? "Generation failed")
      const heroImageUrl = validHeroImageUrl(data?.heroImageUrl) ?? ""
      if (effectiveAiImage && !heroImageUrl) throw new Error(AI_IMAGE_GENERATION_ERROR)

      const result: AILabGenerationResult = {
        ...data.copy,
        palette: data.copy?.palette ?? data.palette,
        hero_image_url: heroImageUrl,
      }
      // Curated-hero-first: when the user has NOT opted into the AI image beta, use
      // the selected (or recommended) curated hero as the background, with its
      // matching palette. The AI still wrote the title/subtitle/copy above.
      if (!effectiveAiImage) {
        // Refine the chip from the full product list now that we have it (no
        // explicit override is touched — effectiveCategory still prefers the chip).
        setBasketCategory(deriveBasketLockCategory(fullBasket))
        const category = requestImageDirection.category_lock ?? deriveBasketLockCategory(fullBasket)
        const curated =
          getCuratedHeroById(selectedCuratedHeroId) ??
          matchCuratedHeroes({ category, promptHint: effectivePrompt, language: inputs.language }).recommended
        if (curated) {
          result.hero_image_url = curated.hero_image_url
          result.palette = curated.palette
        }
      }
      const nextPreview: AILabPreviewState = {
        inputs,
        result,
        fullBasket,
        generatedHeroPrompt: typeof data.heroImagePrompt === "string" ? data.heroImagePrompt : undefined,
        premiumHeroImage: effectiveAiImage,
        regenerateReason: options.regenerateReasonOverride,
      }
      setHeroPreviewImageStatus(effectiveAiImage && heroImageUrl ? "loading" : "idle")
      setPreview(nextPreview)
      setImageDirection(requestImageDirection)
      if (effectiveAiImage) {
        setHeroHistory((current) => [nextPreview, ...current].slice(0, 5))
      }
      setImageGenerationStatus("generated")
      setAcceptedHeroImage(false)
      if (effectiveAiImage) {
        await persistGeneratedHero(nextPreview, effectivePrompt)
      }
    } catch (cause) {
      console.error(cause)
      setImageGenerationStatus("failed")
      setError(cause instanceof Error && cause.message ? cause.message : text.error)
    }
  }

  function acceptHeroImage() {
    if (!aiImage || !preview?.premiumHeroImage || !validHeroImageUrl(preview.result.hero_image_url) || heroPreviewImageStatus === "failed") return
    setAcceptedHeroImage(true)
    setFinalAssemblyStatus(heroPreviewImageStatus === "loaded" ? "ready" : "idle")
    setError(null)
  }

  function handleHeroPreviewLoad() {
    setHeroPreviewImageStatus("loaded")
    if (acceptedHeroImage) {
      setFinalAssemblyStatus("ready")
    }
    setError((current) => (current === HERO_IMAGE_LOAD_ERROR ? null : current))
  }

  function handleHeroPreviewError() {
    setHeroPreviewImageStatus("failed")
    setImageGenerationStatus("failed")
    setAcceptedHeroImage(false)
    setFinalAssemblyStatus("idle")
    setError(HERO_IMAGE_LOAD_ERROR)
  }

  async function selectGeneratedHero(item: GeneratedHeroHistoryItem) {
    const payload = await readGeneratedHeroPayload(item.id)
    const heroImageUrl = validHeroImageUrl(payload?.result.hero_image_url)
    if (!payload || !heroImageUrl) {
      setError("This generated image could not be loaded. Please regenerate it.")
      return
    }

    setPromptHint(item.prompt)
    setLanguage(payload.inputs.language)
    setBasket(basketSummaryFromFullBasket(payload.fullBasket))
    setImageDirection(defaultImageDirection({
      language: payload.inputs.language,
      promptHint: item.prompt,
      basketName: payload.fullBasket.name,
      productNames: payload.fullBasket.items.map((basketItem) => basketItem.product_name),
      imageDirection: payload.inputs.image_direction,
    }))
    setDirectionTouched(Boolean(payload.inputs.image_direction))
    setPreview({ ...payload, premiumHeroImage: true })
    setAiImage(true)
    setAcceptedHeroImage(true)
    setFinalAssemblyStatus("idle")
    setImageGenerationStatus("generated")
    setHeroPreviewImageStatus("loading")
    setSelectedHistoryId(item.id)
    setError(null)
  }

  async function regenerateFromHistory(item: GeneratedHeroHistoryItem) {
    const payload = await readGeneratedHeroPayload(item.id)
    if (!payload) {
      setError("This generated image could not be loaded. Please generate a fresh preview.")
      return
    }

    setPromptHint(item.prompt)
    setLanguage(payload.inputs.language)
    setBasket(basketSummaryFromFullBasket(payload.fullBasket))
    setImageDirection(defaultImageDirection({
      language: payload.inputs.language,
      promptHint: item.prompt,
      basketName: payload.fullBasket.name,
      productNames: payload.fullBasket.items.map((basketItem) => basketItem.product_name),
      imageDirection: payload.inputs.image_direction,
    }))
    setDirectionTouched(Boolean(payload.inputs.image_direction))
    setAiImage(true)
    await generatePreview({
      promptOverride: item.prompt,
      fullBasketOverride: payload.fullBasket,
      inputsOverride: payload.inputs,
      aiImageOverride: true,
    })
  }

  async function removeGeneratedHero(item: GeneratedHeroHistoryItem) {
    await deleteGeneratedHeroPayload(item.id)
    const next = removeGeneratedHeroHistoryItem(item.id)
    setGeneratedHeroes(next)
    if (selectedHistoryId === item.id) {
      setSelectedHistoryId(null)
    }
  }

  async function cookIntoStudio() {
    if (handoffInFlightRef.current) return
    if (!preview) {
      setError(text.error)
      return
    }
    if (aiImage && !hasAcceptedValidPremiumHero) {
      setError("Use this image before opening Flyer Studio.")
      return
    }
    if (!aiImage && preview.premiumHeroImage) {
      setError("Generate a free preview before opening Flyer Studio.")
      return
    }

    handoffInFlightRef.current = true
    setFinalAssemblyStatus("assembling")
    try {
      const sessionId = randomId()
      const flyerId = `ai-${sessionId}`
      const session: AILabSession = {
        id: sessionId,
        inputs: preview.inputs,
        result: preview.result,
        created_at: new Date().toISOString(),
        edit_count: 0,
        flyer_id: flyerId,
      }
      const assembled = assembleAIFlyer(preview.result, preview.inputs, preview.fullBasket, getStoreProfile())
      logImageDiagnostic("final assembled flyer hero image field", {
        imageOptionChecked: aiImage,
        ...imagePresence(assembled.zones.hero.backgroundImage),
        heroMode: assembled.zones.hero.hero_mode,
      })
      const products = preview.fullBasket.items.slice(0, 15).map(aiLabBasketItemToProduct)

      const payload = {
        ...assembled,
        products,
        basket: preview.fullBasket,
        session,
      }
      const heroPreviewUrl = await createHeroThumbnail(assembled.zones.hero.backgroundImage)
      await writeAILabStudioHandoff(flyerId, payload)
      persistAILabLocalDraft(flyerId, payload, heroPreviewUrl)
      saveSession(session, heroPreviewUrl)
      if (selectedHistoryId) {
        setGeneratedHeroes(markGeneratedHeroUsed(selectedHistoryId, flyerId))
      }
      consumeGeneration()
      router.push(`/studio/${flyerId}`)
    } catch (cause) {
      console.error(cause)
      handoffInFlightRef.current = false
      setFinalAssemblyStatus("failed")
      setError(cause instanceof Error && cause.message ? cause.message : text.error)
    }
  }

  if (!entitlement.canAccess) {
    return (
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <section className="rounded-[8px] border bg-card p-8 shadow-sm">
          <div className="flex items-start gap-4">
            <div className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-[#FFF1F3] text-[#ED1648] dark:bg-[#ED1648]/10 dark:text-rose-500">
              <Lock className="size-5" aria-hidden />
            </div>
            <div>
              <h1 className="text-2xl font-black text-foreground">{text.lockedTitle}</h1>
              <p className="mt-2 max-w-2xl text-sm font-medium text-muted-foreground">{text.lockedBody}</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5">
      {entitlement.devPreviewAccess ? (
        <div
          data-testid="ai-lab-dev-preview-badge"
          className="rounded-[8px] border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-black uppercase tracking-wide text-amber-900"
        >
          Dev Preview: Pro access enabled
        </div>
      ) : null}
      <header className="flex flex-col justify-between gap-4 border-b border-[#E5E7EB] pb-5 sm:flex-row sm:items-start">
        <div>
          <h1 className="text-3xl font-black tracking-normal text-[#111827]">{text.title}</h1>
          <p className="mt-2 text-sm font-semibold text-muted-foreground">{text.subtitle}</p>
        </div>
        <AILabCreditBadge language={language} />
      </header>

      <section className="rounded-[8px] border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-black uppercase tracking-wide text-[#6B7280]">{text.stepBasket}</h2>
        <BasketSelector selectedBasketId={basket?.id ?? null} onSelect={handleBasketSelect} language={language} />
      </section>

      <section className="rounded-[8px] border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-black uppercase tracking-wide text-[#6B7280]">{text.stepLanguage}</h2>
        <LanguagePicker
          countryCode={countryCode}
          value={language}
          onChange={(nextLanguage) => {
            if (nextLanguage === "en" || nextLanguage === "mr" || nextLanguage === "hi") {
              setLanguage(nextLanguage)
              setDirectionTouched(false)
              resetPreview()
            }
          }}
        />
      </section>

      <section className="rounded-[8px] border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <h2 className="mb-4 text-sm font-black uppercase tracking-wide text-[#6B7280]">{text.stepPrompt}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {/* Left: describe the flyer */}
          <div className="flex flex-col">
            <label htmlFor="ai-lab-prompt-input" className="text-sm font-bold text-[#111827]">
              {text.promptLabel}
            </label>
            <p className="mb-2 text-xs font-medium text-muted-foreground">{text.promptHelper}</p>
            <textarea
              id="ai-lab-prompt-input"
              value={promptHint}
              onChange={(event) => handlePromptChange(event.target.value)}
              placeholder={text.promptPlaceholder}
              maxLength={200}
              rows={4}
              className="min-h-[104px] flex-1 resize-none rounded-[8px] border border-input bg-background p-3 text-base shadow-sm focus-visible:border-[#ED1648] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ED1648]/30"
              data-testid="ai-lab-prompt"
            />
            <p className="mt-3 rounded-[8px] border border-[#E5E7EB] bg-[#F9FAFB] p-2.5 text-xs font-medium text-[#4B5563]" data-testid="ai-lab-hero-helper">
              AI creates the hero background. Product names, prices, language, and basket products are controlled by your flyer.
            </p>
            <div className="mt-4 grid gap-3" data-testid="ai-lab-direction-questions">
              <fieldset data-testid="ai-lab-category-lock">
                <legend className="mb-1.5 text-xs font-black uppercase tracking-wide text-[#6B7280]">Category (locks the hero)</legend>
                <div className="flex flex-wrap gap-2">
                  {HERO_CATEGORY_CHIP_OPTIONS.map((option) => {
                    const active = Boolean(basket) && effectiveCategory === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        data-testid={`ai-lab-category-${option.value}`}
                        onClick={() =>
                          updateImageDirection({
                            category_lock: imageDirection.category_lock === option.value ? null : option.value,
                          })
                        }
                        className={
                          active
                            ? "rounded-[8px] border border-[#ED1648] bg-[#FFF1F3] px-3 py-1.5 text-xs font-black text-[#C8103A]"
                            : "rounded-[8px] border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#374151] hover:border-[#ED1648]/50"
                        }
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
                <p className="mt-1.5 text-[11px] font-medium text-muted-foreground">
                  Auto-detected from your basket. The basket decides the category — your prompt only sets the
                  occasion/theme. Pick a chip to override.
                </p>
              </fieldset>
              <fieldset>
                <legend className="mb-1.5 text-xs font-black uppercase tracking-wide text-[#6B7280]">Hero style</legend>
                <div className="flex flex-wrap gap-2">
                  {AI_LAB_HERO_STYLE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={imageDirection.heroStyle === option.value}
                      data-testid={`ai-lab-direction-heroStyle-${option.value}`}
                      onClick={() => updateImageDirection({ heroStyle: option.value })}
                      className={
                        imageDirection.heroStyle === option.value
                          ? "rounded-[8px] border border-[#ED1648] bg-[#FFF1F3] px-3 py-1.5 text-xs font-black text-[#C8103A]"
                          : "rounded-[8px] border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#374151] hover:border-[#ED1648]/50"
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-1.5 text-xs font-black uppercase tracking-wide text-[#6B7280]">Vibe</legend>
                <div className="flex flex-wrap gap-2">
                  {AI_LAB_VIBE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={imageDirection.vibe === option.value}
                      data-testid={`ai-lab-direction-vibe-${option.value}`}
                      onClick={() => updateImageDirection({ vibe: option.value })}
                      className={
                        imageDirection.vibe === option.value
                          ? "rounded-[8px] border border-[#ED1648] bg-[#FFF1F3] px-3 py-1.5 text-xs font-black text-[#C8103A]"
                          : "rounded-[8px] border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#374151] hover:border-[#ED1648]/50"
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend className="mb-1.5 text-xs font-black uppercase tracking-wide text-[#6B7280]">Text style</legend>
                <div className="flex flex-wrap gap-2">
                  {AI_LAB_TEXT_STYLE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={imageDirection.textStyle === option.value}
                      data-testid={`ai-lab-direction-textStyle-${option.value}`}
                      onClick={() => updateImageDirection({ textStyle: option.value })}
                      className={
                        imageDirection.textStyle === option.value
                          ? "rounded-[8px] border border-[#ED1648] bg-[#FFF1F3] px-3 py-1.5 text-xs font-black text-[#C8103A]"
                          : "rounded-[8px] border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#374151] hover:border-[#ED1648]/50"
                      }
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          </div>
          {/* Right: curated hero selection + preview + AI beta opt-in */}
          <div data-testid="ai-lab-hero-preview-card" className="flex flex-col gap-3 rounded-[8px] bg-[#FAFAFA] p-4">
            {/* Curated-hero-first: recommended heroes are the default, production-safe path. */}
            <section data-testid="ai-lab-curated-heroes" className="grid gap-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#111827]">{text.curatedHeading}</h3>
                {curatedHeroes.length ? (
                  <span className="rounded-full bg-[#F3F4F6] px-2 py-0.5 text-[11px] font-bold text-[#4B5563]">
                    {curatedHeroes.length}
                  </span>
                ) : null}
              </div>
              <p className="text-xs font-medium text-muted-foreground">{text.curatedSub}</p>
              {curatedHeroes.length ? (
                <div className="grid grid-cols-3 gap-2">
                  {curatedHeroes.map((hero) => {
                    const selected = selectedCuratedHeroId === hero.id
                    return (
                      <button
                        key={hero.id}
                        type="button"
                        aria-pressed={selected}
                        data-testid={`ai-lab-curated-hero-${hero.id}`}
                        onClick={() => selectCuratedHero(hero)}
                        title={hero.name}
                        className={
                          selected
                            ? "relative overflow-hidden rounded-[8px] border-2 border-[#ED1648] bg-white text-left shadow-sm"
                            : "relative overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-white text-left hover:border-[#ED1648]/50"
                        }
                      >
                        <div className="relative aspect-video bg-[#F3F4F6]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={hero.preview_image_url} alt={hero.name} className="h-full w-full object-cover" />
                          {hero.recommended ? (
                            <span className="absolute left-1 top-1 rounded-full bg-[#ED1648] px-1.5 py-0.5 text-[9px] font-black uppercase text-white">
                              {text.recommendedBadge}
                            </span>
                          ) : null}
                          {selected ? (
                            <span className="absolute right-1 top-1 grid size-4 place-items-center rounded-full bg-emerald-600 text-white">
                              <CheckCircle2 className="size-3" aria-hidden />
                            </span>
                          ) : null}
                        </div>
                        <div className="line-clamp-2 px-1.5 py-1 text-[10px] font-bold leading-tight text-[#374151]">
                          {language === "mr" ? hero.name_mr : hero.name}
                        </div>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <div className="rounded-[8px] border border-dashed border-[#D1D5DB] bg-white p-3 text-xs font-semibold text-muted-foreground">
                  {text.curatedEmpty}
                </div>
              )}
              {curatedFallback ? (
                <p
                  data-testid="ai-lab-curated-fallback-note"
                  className="rounded-[8px] border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-900"
                >
                  {text.curatedFallbackMsg}
                </p>
              ) : null}
            </section>

            {/* AI image generation is an opt-in beta, not the default path. */}
            <label className="flex cursor-pointer items-start gap-2.5 rounded-[8px] border border-[#E5E7EB] bg-white p-2.5">
              <input
                type="checkbox"
                checked={aiImage}
                onChange={(event) => handleImageToggle(event.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-[#ED1648]"
                data-testid="ai-lab-image-toggle"
              />
              <span className="text-sm font-bold text-[#111827]">
                {text.aiImageLabel}
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{text.aiImageHelper}</span>
              </span>
            </label>
            <div className="relative aspect-video overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-white">
              {previewImageUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewImageUrl}
                    alt="Generated supermarket flyer hero preview"
                    data-testid="ai-lab-generated-hero-preview"
                    onLoad={handleHeroPreviewLoad}
                    onError={handleHeroPreviewError}
                    className="h-full w-full object-cover transition duration-500"
                  />
                  {hasAcceptedValidPremiumHero && !loading ? (
                    <div className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-black text-white shadow-sm">
                      <CheckCircle2 className="size-3.5" aria-hidden /> Accepted
                    </div>
                  ) : null}
                </>
              ) : null}
              {!aiImage && curatedPreviewUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={curatedPreviewUrl}
                    alt="Selected curated hero preview"
                    data-testid="ai-lab-curated-hero-image"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#111827]/85 px-2.5 py-1 text-xs font-black text-white shadow-sm">
                    {selectedCuratedHero ? (language === "mr" ? selectedCuratedHero.name_mr : selectedCuratedHero.name) : "Curated hero"}
                  </div>
                </>
              ) : null}
              {aiImage && imageGenerationStatus === "generating" ? (
                <div data-testid="ai-lab-hero-generating" className="absolute inset-0 z-20 grid place-items-center bg-[#FFF7F7]/90 p-4 text-center backdrop-blur-[2px]">
                  <div data-testid="ai-lab-reveal-skeleton" className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.92)_0%,rgba(237,22,72,0.14)_45%,rgba(255,255,255,0.82)_100%)] opacity-95 animate-pulse" />
                  <div className="relative z-10 rounded-[8px] bg-white/80 px-4 py-3 shadow-sm">
                    <Loader2 className="mx-auto mb-3 size-7 animate-spin text-[#ED1648]" aria-hidden />
                    <div className="text-sm font-black text-[#111827]">Generating hero image... {generationElapsedSeconds}s</div>
                    <div className="mt-1 text-xs font-bold text-[#4B5563]">This can take 20-60 seconds.</div>
                    <div className="mt-1 text-xs font-semibold text-muted-foreground">{text.loading[loadingIndex]}</div>
                  </div>
                </div>
              ) : aiImage && imageGenerationStatus === "failed" ? (
                <div data-testid="ai-lab-hero-error" className="absolute inset-0 z-20 grid place-items-center bg-red-50 p-4 text-center text-sm font-bold text-red-800">
                  {error ?? AI_IMAGE_GENERATION_ERROR}
                </div>
              ) : !previewImageUrl && !curatedPreviewUrl ? (
                <div data-testid="ai-lab-hero-preview-placeholder" className="grid h-full place-items-center border-2 border-dashed border-muted-foreground/25 px-3 text-center text-xs font-semibold text-muted-foreground">
                  {aiImage ? text.aiImageOn : text.aiImageOff}
                </div>
              ) : null}
            </div>
            <Button
              type="button"
              size="lg"
              data-testid="generate-ai-hero"
              onClick={() => void generatePreview()}
              disabled={ctaDisabled}
              className="h-12 w-full bg-[#ED1648] px-5 text-base font-black text-white hover:bg-[#C8103A]"
            >
              {loading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Sparkles className="size-5" aria-hidden />}
              {generateButtonLabel}
            </Button>
            {preview || imageGenerationStatus === "failed" ? (
              <div className="grid gap-3">
                <div className="flex flex-wrap gap-2">
                  {hasGeneratedHeroImage && !acceptedHeroImage ? (
                    <Button
                      type="button"
                      size="sm"
                      data-testid="use-ai-image"
                      onClick={acceptHeroImage}
                      className="bg-[#111827] text-white hover:bg-[#2D3340]"
                    >
                      <CheckCircle2 className="size-4" aria-hidden /> Use this image
                    </Button>
                  ) : null}
                  {hasMultipleHeroVersions ? <span className="inline-flex items-center rounded-full bg-[#F3F4F6] px-2.5 text-xs font-bold text-[#4B5563]">{heroHistory.length} versions</span> : null}
                  {aiImage ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      data-testid="ai-lab-use-curated-instead"
                      onClick={switchToCuratedHero}
                    >
                      Use curated hero instead
                    </Button>
                  ) : null}
                </div>
                {hasGeneratedHeroImage ? (
                  <div className="rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
                    Before using, check: no store logo, no prices, no footer, category looks right, products match your basket.
                    <ul data-testid="ai-lab-preview-checklist" className="mt-1.5 grid list-disc gap-0.5 pl-4 font-medium">
                      <li>Correct supermarket category</li>
                      <li>No wrong-category products</li>
                      <li>No fake product names</li>
                      <li>No regional-language labels unless selected</li>
                      <li>No store logo</li>
                      <li>No prices</li>
                      <li>No footer</li>
                      <li>No product grid</li>
                    </ul>
                  </div>
                ) : null}
                {hasGeneratedHeroImage ? (
                  <div>
                    <div className="mb-2 text-xs font-black uppercase tracking-wide text-[#6B7280]">Regenerate cleaner</div>
                    <div data-testid="ai-lab-contextual-regenerate-actions" className="flex flex-wrap gap-2">
                      {CLEAN_REGENERATE_ACTIONS.map((action) => (
                        <button
                          key={action}
                          type="button"
                          onClick={() => applyRegenerateAction(action)}
                          disabled={loading}
                          className="rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#2D3340] transition hover:border-[#ED1648]/50 hover:bg-[#FFF1F3] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {action}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
                <div>
                  <div className="mb-2 text-xs font-black uppercase tracking-wide text-[#6B7280]">Improve prompt</div>
                  <div className="flex flex-wrap gap-2">
                    {contextualSuggestionChips.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => applySuggestion(suggestion)}
                        className="rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-bold text-[#2D3340] transition hover:border-[#ED1648]/50 hover:bg-[#FFF1F3]"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {canShowCook ? (
        <section data-testid="ai-lab-cook-panel" className="rounded-[8px] border border-[#E5E7EB] bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm font-semibold text-muted-foreground">{text.helper}</div>
            <Button
              type="button"
              size="lg"
              data-testid="ai-lab-cook-into-studio"
              onClick={() => void cookIntoStudio()}
              disabled={finalAssemblyStatus === "assembling"}
              className="h-12 bg-[#111827] px-5 text-base font-black text-white hover:bg-[#2D3340]"
            >
              {finalAssemblyStatus === "assembling" ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ArrowRight className="size-5" aria-hidden />}
              {finalAssemblyStatus === "assembling" ? COOK_PROGRESS_STEPS[cookProgressIndex] : COOK_INTO_ALPHENTA_STUDIO_LABEL}
            </Button>
          </div>
          {finalAssemblyStatus === "assembling" ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-5" data-testid="ai-lab-cook-progress">
              {COOK_PROGRESS_STEPS.map((step, index) => (
                <div
                  key={step}
                  className={
                    index <= cookProgressIndex
                      ? "rounded-[8px] border border-[#111827] bg-[#111827] px-2 py-2 text-center text-[11px] font-black text-white"
                      : "rounded-[8px] border border-[#E5E7EB] bg-[#F9FAFB] px-2 py-2 text-center text-[11px] font-bold text-[#6B7280]"
                  }
                >
                  {step}
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      {error ? (
        <div className="flex flex-col gap-2 rounded-[8px] border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => setError(null)}>
            {text.retry}
          </Button>
        </div>
      ) : null}

      <section className="rounded-[8px] border border-[#E5E7EB] bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-lg font-black text-[#111827]">{text.generatedImagesHeading}</h2>
          <p className="mt-1 text-sm font-semibold text-muted-foreground">
            Your recent custom AI (Beta) hero images. Reuse one or generate another version. Separate from the
            curated heroes above.
          </p>
        </div>
        {generatedHeroes.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {generatedHeroes.map((item) => (
              <article
                key={item.id}
                data-testid="ai-lab-history-card"
                className="overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-[#FAFAFA]"
              >
                <div className="relative aspect-video bg-white">
                  {item.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image_url}
                      alt={historyPromptText(item.prompt, "Generated AI hero image")}
                      data-testid="ai-lab-history-image"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full place-items-center px-3 text-center text-xs font-semibold text-muted-foreground">
                      Image stored for reuse
                    </div>
                  )}
                  {selectedHistoryId === item.id ? (
                    <span className="absolute right-2 top-2 rounded-full bg-[#111827] px-2 py-1 text-[10px] font-black uppercase text-white">
                      Selected
                    </span>
                  ) : null}
                </div>
                <div className="grid gap-3 p-3">
                  <div className="grid gap-1">
                    <div className="line-clamp-2 text-sm font-black text-[#111827]">
                      {historyPromptText(item.prompt, "AI hero image")}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                      <span>{languageLabel(item.language)}</span>
                      <span aria-hidden>|</span>
                      <span>{displayTime(item.created_at)}</span>
                    </div>
                    <span
                      className={
                        item.status === "used"
                          ? "mt-1 w-fit rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-black text-emerald-700"
                          : "mt-1 w-fit rounded-full bg-sky-100 px-2 py-0.5 text-xs font-black text-sky-700"
                      }
                    >
                      {item.status === "used" ? "Used in flyer" : "Generated"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" onClick={() => void selectGeneratedHero(item)}>
                      <CheckCircle2 className="size-4" aria-hidden /> Use this image
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => void regenerateFromHistory(item)}>
                      <RefreshCw className="size-4" aria-hidden /> Regenerate
                    </Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => void removeGeneratedHero(item)}>
                      <Trash2 className="size-4" aria-hidden /> Remove
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-[8px] border border-dashed border-[#D1D5DB] bg-[#FAFAFA] p-4 text-sm font-semibold text-muted-foreground">
            Generate an AI hero image to keep recent versions here.
          </div>
        )}
      </section>

    </div>
  )
}
