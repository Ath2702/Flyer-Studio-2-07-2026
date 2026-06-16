import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import AILabPage from "@/app/(app)/ai-lab/page"
import { AI_LAB_LOCAL_BASKET_DRAFT_ID } from "@/lib/ai-lab/local-basket"
import type { BasketSummary, BasketWithItems } from "@/lib/baskets"

const push = vi.fn()
const consumeGeneration = vi.fn()
const writeAILabStudioHandoff = vi.fn<(flyerId: string, payload: unknown) => Promise<void>>(async () => {})
const persistAILabLocalDraft = vi.fn<(flyerId: string, payload: unknown, heroPreviewUrl?: string | null) => boolean>(() => true)
const createHeroThumbnail = vi.fn<(url: string | null | undefined) => Promise<string>>(async () => "data:image/jpeg;base64,thumb")

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}))

vi.mock("@/components/ai-lab/AILabCreditBadge", () => ({
  AILabCreditBadge: () => <div data-testid="ai-lab-credit-badge" />,
}))

vi.mock("@/components/ai-lab/BasketSelector", () => ({
  BasketSelector: ({ onSelect }: { onSelect: (basket: BasketSummary) => void }) => (
    <button
      type="button"
      data-testid="select-busicuit-basket"
      onClick={() =>
        onSelect({
          id: AI_LAB_LOCAL_BASKET_DRAFT_ID,
          store_id: "local-device",
          name: "busicuit",
          created_at: "2026-06-14T00:00:00.000Z",
          preview_image_url: null,
          item_count: 15,
          item_image_urls: [],
        })
      }
    >
      Select busicuit basket
    </button>
  ),
}))

vi.mock("@/components/ai-lab/LanguagePicker", () => ({
  LanguagePicker: ({ value, onChange }: { value: string; onChange: (language: string) => void }) => (
    <div>
      <button type="button" data-testid="ai-lab-language-en" aria-pressed={value === "en"} onClick={() => onChange("en")}>
        English
      </button>
      <button type="button" data-testid="ai-lab-language-mr" aria-pressed={value === "mr"} onClick={() => onChange("mr")}>
        Marathi
      </button>
    </div>
  ),
}))

vi.mock("@/lib/ai-lab/credits", () => ({
  AI_LAB_CREDITS_CHANGED_EVENT: "ai-lab-credits-changed",
  canGenerate: vi.fn(() => true),
  consumeGeneration: () => consumeGeneration(),
  getEditsRemaining: vi.fn(() => 3),
  getGenerationsRemaining: vi.fn(() => 5),
}))

vi.mock("@/lib/ai-lab/local-basket", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai-lab/local-basket")>()
  return {
    ...actual,
    getLocalBasketDraftWithItems: vi.fn(() => fullBasket),
  }
})

vi.mock("@/lib/ai-lab/studio-handoff", () => ({
  createHeroThumbnail: (url: string | null | undefined) => createHeroThumbnail(url),
  persistAILabLocalDraft: (flyerId: string, payload: unknown, heroPreviewUrl?: string | null) => persistAILabLocalDraft(flyerId, payload, heroPreviewUrl),
  writeAILabStudioHandoff: (flyerId: string, payload: unknown) => writeAILabStudioHandoff(flyerId, payload),
}))

vi.mock("@/lib/billing/entitlements", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/billing/entitlements")>()
  return {
    ...actual,
    useAILabEntitlement: () => ({
      canAccess: true,
      devPreviewAccess: true,
      generationsRemaining: 5,
      editsRemainingForFlyer: vi.fn(() => 3),
    }),
  }
})

vi.mock("@/lib/store-profile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/store-profile")>()
  return {
    ...actual,
    getStoreProfile: () => storeProfile,
    useStoreProfile: () => storeProfile,
  }
})

const AI_IMAGE_GENERATION_ERROR = "AI image could not be generated. Try again or uncheck premium image."
const HERO_IMAGE_LOAD_ERROR = "Hero image could not be loaded. Generate again or select another saved image."
const COOK_INTO_ALPHENTA_STUDIO_LABEL = ["Cook into", ["Alphenta", "Flyer", "Studio"].join(" ")].join(" ")

const storeProfile = {
  name: "City Fresh Mart",
  logo_url: "https://example.com/logo.png",
  whatsapp_number: "+91 9876543210",
  phone: "+91 9999999999",
  address: "MG Road",
  city: "Pune",
  primary_color: "#ED1648",
  accent_color: "#FFD700",
  default_paper_size: "A4" as const,
  default_language: "en" as const,
  price_code: "MRP",
  currency: "INR" as const,
  currency_symbol: "Rs",
  country_code: "IN",
  disclaimer: "Offers valid while stocks last.",
}

const fullBasket: BasketWithItems = {
  id: AI_LAB_LOCAL_BASKET_DRAFT_ID,
  store_id: "local-device",
  name: "busicuit",
  created_at: "2026-06-14T00:00:00.000Z",
  preview_image_url: null,
  items: Array.from({ length: 15 }, (_, index) => ({
    id: `item-${index + 1}`,
    basket_id: AI_LAB_LOCAL_BASKET_DRAFT_ID,
    position: index,
    product_name: `Biscuit Pack ${index + 1}`,
    price: 10 + index,
    mrp: 20 + index,
    unit: "1 pc",
    image_url: `https://example.com/biscuit-${index + 1}.png`,
    image_bank_id: null,
  })),
}

const copy = {
  offer_headline: "HOLI BISCUIT DHAMAKA",
  offer_subheadline: "Colourful weekend snacks for every family",
  offer_date_text: "Valid 14-16 Jun 2026",
  primary_color: "#E53935",
  accent_color: "#FFD600",
  card_background_color: "#FFF7ED",
  product_area_background: "#FDE68A",
  footer_background_color: "#7F1D1D",
  footer_text_color: "#FFFFFF",
  price_badge_color: "#DC2626",
  offer_badge_color: "#16A34A",
  palette: {
    primary_color: "#E53935",
    accent_color: "#FFD600",
    grid_bg: "#FDE68A",
    card_bg: "#FFF7ED",
    grid_border_color: "#F97316",
    price_badge_color: "#DC2626",
    discount_badge_bg: "#16A34A",
    footer_bg: "#7F1D1D",
    footer_text_color: "#FFFFFF",
    footer_accent_color: "#FFD600",
  },
  recommended_layout: "uniform-grid",
}

function apiPayload(heroImageUrl = "data:image/png;base64,hero-1") {
  return {
    copy,
    heroImageUrl,
    heroImagePrompt: "Create exactly one standalone 16:9 landscape supermarket flyer hero image.",
    palette: copy.palette,
    tier: "standard",
    imageLimitReached: false,
  }
}

function mockSuccess(heroImageUrl = "data:image/png;base64,hero-1") {
  vi.mocked(fetch).mockResolvedValueOnce({
    ok: true,
    json: async () => apiPayload(heroImageUrl),
  } as Response)
}

function selectBasketAndPremiumPrompt() {
  render(<AILabPage />)
  fireEvent.click(screen.getByTestId("select-busicuit-basket"))
  fireEvent.change(screen.getByTestId("ai-lab-prompt"), { target: { value: "holi special offer" } })
  fireEvent.click(screen.getByTestId("ai-lab-image-toggle"))
}

describe("AI Lab preview-first hero workflow", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn())
    push.mockReset()
    consumeGeneration.mockReset()
    writeAILabStudioHandoff.mockClear()
    persistAILabLocalDraft.mockClear()
    createHeroThumbnail.mockClear()
    sessionStorage.clear()
    localStorage.clear()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it("shows an empty preview placeholder before generation", () => {
    render(<AILabPage />)

    expect(screen.getByTestId("ai-lab-hero-preview-placeholder")).toBeInTheDocument()
    expect(screen.queryByTestId("ai-lab-generated-hero-preview")).not.toBeInTheDocument()
  })

  it("uses a free-background preview action when premium image is off", () => {
    render(<AILabPage />)

    const previewCard = screen.getByTestId("ai-lab-hero-preview-card")
    expect(within(previewCard).getByRole("button", { name: "Generate Preview" })).toBeInTheDocument()
    expect(within(previewCard).queryByRole("button", { name: "Generate Hero Image" })).not.toBeInTheDocument()
  })

  it("renders three simple image direction questions with smart defaults", () => {
    render(<AILabPage />)

    expect(screen.getByText("Hero style")).toBeInTheDocument()
    expect(screen.getByText("Vibe")).toBeInTheDocument()
    expect(screen.getByText("Text style")).toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-direction-heroStyle-products-only")).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("ai-lab-direction-vibe-big-discount-energy")).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("ai-lab-direction-textStyle-bold-3d-retail-title")).toHaveAttribute("aria-pressed", "true")

    fireEvent.click(screen.getByTestId("ai-lab-language-mr"))

    expect(screen.getByTestId("ai-lab-direction-textStyle-minimal-no-text")).toHaveAttribute("aria-pressed", "true")
  })

  it("shows loading and then the generated hero inside the AI Lab preview box", async () => {
    let resolveFetch: (value: Response) => void = () => {}
    vi.mocked(fetch).mockReturnValueOnce(new Promise<Response>((resolve) => {
      resolveFetch = resolve
    }))
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))

    expect(screen.getByTestId("ai-lab-hero-generating")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Generating Hero Image..." })).toBeDisabled()
    resolveFetch({
      ok: true,
      json: async () => apiPayload("data:image/png;base64,hero-loading"),
    } as Response)

    const preview = await screen.findByTestId("ai-lab-generated-hero-preview")
    expect(preview).toHaveAttribute("src", "data:image/png;base64,hero-loading")
    expect(screen.getByRole("button", { name: "Generate Another Version" })).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })

  it("shows an elapsed timer, helper text, and reveal skeleton while generating", async () => {
    vi.useFakeTimers()
    let resolveFetch: (value: Response) => void = () => {}
    vi.mocked(fetch).mockReturnValueOnce(new Promise<Response>((resolve) => {
      resolveFetch = resolve
    }))
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))

    expect(screen.getByTestId("ai-lab-hero-generating")).toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-reveal-skeleton")).toBeInTheDocument()
    expect(screen.getByText("Generating hero image... 0s")).toBeInTheDocument()
    expect(screen.getByText("This can take 20-60 seconds.")).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(12_000)
    })

    expect(screen.getByText("Generating hero image... 12s")).toBeInTheDocument()

    vi.useRealTimers()
    await act(async () => {
      resolveFetch({
        ok: true,
        json: async () => apiPayload("data:image/png;base64,timer-hero"),
      } as Response)
    })
    expect(await screen.findByTestId("ai-lab-generated-hero-preview")).toHaveAttribute("src", "data:image/png;base64,timer-hero")
  })

  it("lets the user generate from a short non-expert prompt and sends direction choices", async () => {
    mockSuccess("data:image/png;base64,short-prompt")
    render(<AILabPage />)
    fireEvent.click(screen.getByTestId("select-busicuit-basket"))
    fireEvent.change(screen.getByTestId("ai-lab-prompt"), { target: { value: "oil ghee sale" } })
    fireEvent.click(screen.getByTestId("ai-lab-image-toggle"))

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))

    await screen.findByTestId("ai-lab-generated-hero-preview")
    const body = JSON.parse(String(vi.mocked(fetch).mock.calls[0]?.[1]?.body))
    expect(body.promptHint).toBe("oil ghee sale")
    expect(body.imageDirection).toEqual({
      heroStyle: "products-only",
      vibe: "big-discount-energy",
      textStyle: "bold-3d-retail-title",
      category_lock: null,
    })
  })

  it("shows the clear preview error when the image provider fails", async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: AI_IMAGE_GENERATION_ERROR, code: "image_generation_failed" }),
    } as Response)
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))

    expect(await screen.findByTestId("ai-lab-hero-error")).toHaveTextContent(AI_IMAGE_GENERATION_ERROR)
    expect(screen.queryByTestId("ai-lab-generated-hero-preview")).not.toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })

  it("regenerates the preview image before editor handoff", async () => {
    mockSuccess("data:image/png;base64,hero-1")
    mockSuccess("data:image/png;base64,hero-2")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    expect(await screen.findByTestId("ai-lab-generated-hero-preview")).toHaveAttribute("src", "data:image/png;base64,hero-1")

    fireEvent.click(screen.getByRole("button", { name: "Generate Another Version" }))

    expect(await screen.findByTestId("ai-lab-generated-hero-preview")).toHaveAttribute("src", "data:image/png;base64,hero-2")
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(push).not.toHaveBeenCalled()
  })

  it("keeps the previous hero visible under the reveal overlay while regenerating", async () => {
    mockSuccess("data:image/png;base64,hero-1")
    let resolveSecondFetch: (value: Response) => void = () => {}
    vi.mocked(fetch).mockReturnValueOnce(new Promise<Response>((resolve) => {
      resolveSecondFetch = resolve
    }))
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    expect(await screen.findByTestId("ai-lab-generated-hero-preview")).toHaveAttribute("src", "data:image/png;base64,hero-1")

    fireEvent.click(screen.getByRole("button", { name: "Generate Another Version" }))

    expect(screen.getByTestId("ai-lab-generated-hero-preview")).toHaveAttribute("src", "data:image/png;base64,hero-1")
    expect(screen.getByTestId("ai-lab-reveal-skeleton")).toBeInTheDocument()

    resolveSecondFetch({
      ok: true,
      json: async () => apiPayload("data:image/png;base64,hero-2"),
    } as Response)

    expect(await screen.findByTestId("ai-lab-generated-hero-preview")).toHaveAttribute("src", "data:image/png;base64,hero-2")
  })

  it("updates the prompt when a contextual suggestion chip is clicked", async () => {
    mockSuccess()
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    await screen.findByTestId("ai-lab-generated-hero-preview")
    fireEvent.click(screen.getByRole("button", { name: "Use warmer Holi colors" }))

    expect(screen.getByTestId("ai-lab-prompt")).toHaveValue("holi special offer. Use warmer Holi colors")
  })

  it("renders safety QA copy and contextual cleaner regeneration actions after generation", async () => {
    mockSuccess("data:image/png;base64,safe-hero")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    await screen.findByTestId("ai-lab-generated-hero-preview")

    expect(screen.getByText("Before using, check: no store logo, no prices, no footer, category looks right, products match your basket.")).toBeInTheDocument()
    const regenerateActions = within(screen.getByTestId("ai-lab-contextual-regenerate-actions"))
    for (const label of [
      "Use basket products more strictly",
      "No brand logos",
      "Products only",
      "Less clutter",
      "Match Indian supermarket style",
      "Use reference style",
      "Remove unrelated products",
      "Make title safer",
    ]) {
      expect(regenerateActions.getByRole("button", { name: label })).toBeInTheDocument()
    }
  })

  it("contextual regenerate actions send structured cleanup reasons and regenerate immediately", async () => {
    mockSuccess("data:image/png;base64,first-safe")
    mockSuccess("data:image/png;base64,strict-basket")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    await screen.findByTestId("ai-lab-generated-hero-preview")

    fireEvent.click(screen.getByRole("button", { name: "Use basket products more strictly" }))

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    const secondBody = JSON.parse(String(vi.mocked(fetch).mock.calls[1]?.[1]?.body))
    expect(secondBody.promptHint).toContain("Use basket products more strictly")
    expect(secondBody.regenerateReason).toBe("basket_strict")
    expect(secondBody.imageDirection.heroStyle).toBe("products-only")
    expect(await screen.findByTestId("ai-lab-generated-hero-preview")).toHaveAttribute("src", "data:image/png;base64,strict-basket")
  })

  it("maps Indian market and reference cleanup buttons to structured prompt flags", async () => {
    mockSuccess("data:image/png;base64,first-safe")
    mockSuccess("data:image/png;base64,indian-market")
    mockSuccess("data:image/png;base64,reference-style")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    await screen.findByTestId("ai-lab-generated-hero-preview")

    fireEvent.click(screen.getByRole("button", { name: "Match Indian supermarket style" }))
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[1]?.[1]?.body)).regenerateReason).toBe("indian_market_style")

    fireEvent.click(screen.getByRole("button", { name: "Use reference style" }))
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(3))
    expect(JSON.parse(String(vi.mocked(fetch).mock.calls[2]?.[1]?.body)).regenerateReason).toBe("reference_style")
  })

  it("requires accepting the generated hero before cooking into Studio", async () => {
    mockSuccess("data:image/png;base64,accepted-hero")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    const preview = await screen.findByTestId("ai-lab-generated-hero-preview")

    expect(screen.queryByTestId("ai-lab-cook-into-studio")).not.toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()

    fireEvent.click(screen.getByTestId("use-ai-image"))
    fireEvent.load(preview)
    expect(screen.getByRole("button", { name: COOK_INTO_ALPHENTA_STUDIO_LABEL })).toBeInTheDocument()

    fireEvent.click(screen.getByTestId("ai-lab-cook-into-studio"))

    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/studio\/ai-/)))
    expect(writeAILabStudioHandoff).toHaveBeenCalledOnce()
    const [flyerId, payload] = writeAILabStudioHandoff.mock.calls[0]
    expect(flyerId).toEqual(expect.stringMatching(/^ai-/))
    expect(JSON.stringify(payload)).toContain("data:image/png;base64,accepted-hero")
    expect(JSON.stringify(payload)).toContain("#FDE68A")
    expect(persistAILabLocalDraft).toHaveBeenCalledWith(flyerId, payload, "data:image/jpeg;base64,thumb")
    expect(consumeGeneration).toHaveBeenCalledOnce()
  })

  it("shows cook progress and prevents duplicate handoff clicks", async () => {
    let finishHandoff: () => void = () => {}
    writeAILabStudioHandoff.mockImplementationOnce(
      () => new Promise<void>((resolve) => {
        finishHandoff = resolve
      })
    )
    mockSuccess("data:image/png;base64,cook-loading")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    const preview = await screen.findByTestId("ai-lab-generated-hero-preview")
    fireEvent.click(screen.getByTestId("use-ai-image"))
    fireEvent.load(preview)

    const cookButton = screen.getByTestId("ai-lab-cook-into-studio")
    fireEvent.click(cookButton)
    fireEvent.click(cookButton)

    expect(await screen.findByText("Preparing your flyer...")).toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-cook-into-studio")).toBeDisabled()
    expect(writeAILabStudioHandoff).toHaveBeenCalledTimes(1)

    finishHandoff()
    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/studio\/ai-/)))
  })

  it("saves a generated hero into the Generated Images section", async () => {
    mockSuccess("data:image/png;base64,history-hero")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))

    expect(await screen.findByText("Generated Images")).toBeInTheDocument()
    expect(
      screen.getByText(
        "Your recent custom AI (Beta) hero images. Reuse one or generate another version. Separate from the curated heroes above."
      )
    ).toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-history-card")).toHaveTextContent("holi special offer")
    expect(screen.getByTestId("ai-lab-history-card")).toHaveTextContent("Generated")
    expect(screen.getByTestId("ai-lab-history-image")).toHaveAttribute("src", "data:image/jpeg;base64,thumb")
  })

  it("records the cleanup regenerate reason in local generated hero history metadata", async () => {
    mockSuccess("data:image/png;base64,first-safe")
    mockSuccess("data:image/png;base64,basket-strict")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    await screen.findByTestId("ai-lab-generated-hero-preview")
    fireEvent.click(screen.getByRole("button", { name: "Use basket products more strictly" }))

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("alphenta_ai_lab_generated_heroes_v1") ?? "[]")
      expect(stored[0]).toMatchObject({
        regenerate_reason: "basket_strict",
      })
    })
  })

  it("shows persisted generated images after the AI Lab page is reopened", () => {
    localStorage.setItem(
      "alphenta_ai_lab_generated_heroes_v1",
      JSON.stringify([
        {
          id: "history-1",
          prompt: "weekend grocery blast",
          language: "en",
          image_url: "data:image/jpeg;base64,persisted-thumb",
          palette_json: copy.palette,
          status: "generated",
          used_flyer_id: null,
          created_at: "2026-06-15T09:00:00.000Z",
        },
      ])
    )

    render(<AILabPage />)

    expect(screen.getByText("Generated Images")).toBeInTheDocument()
    expect(screen.getByText("weekend grocery blast")).toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-history-image")).toHaveAttribute("src", "data:image/jpeg;base64,persisted-thumb")
  })

  it("uses a persisted generated image for final flyer assembly", async () => {
    const payload = {
      inputs: { basket_id: fullBasket.id, language: "en", paper_size: "A4" },
      result: { ...copy, hero_image_url: "data:image/png;base64,persisted-full" },
      fullBasket,
      generatedHeroPrompt: "Create exactly one standalone 16:9 landscape supermarket flyer hero image.",
    }
    localStorage.setItem(
      "alphenta_ai_lab_generated_heroes_v1",
      JSON.stringify([
        {
          id: "history-use",
          prompt: "weekend grocery blast",
          language: "en",
          image_url: "data:image/jpeg;base64,persisted-thumb",
          palette_json: copy.palette,
          status: "generated",
          used_flyer_id: null,
          created_at: "2026-06-15T09:00:00.000Z",
        },
      ])
    )
    localStorage.setItem("alphenta_ai_lab_generated_hero_payload_history-use", JSON.stringify(payload))
    render(<AILabPage />)

    fireEvent.click(screen.getByRole("button", { name: "Use this image" }))

    const preview = await screen.findByTestId("ai-lab-generated-hero-preview")
    expect(preview).toHaveAttribute("src", "data:image/png;base64,persisted-full")
    fireEvent.load(preview)
    expect(await screen.findByTestId("ai-lab-cook-into-studio")).toBeInTheDocument()

    fireEvent.click(screen.getByTestId("ai-lab-cook-into-studio"))

    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/studio\/ai-/)))
    const stored = JSON.parse(localStorage.getItem("alphenta_ai_lab_generated_heroes_v1") ?? "[]")
    expect(stored[0]).toMatchObject({ status: "used", used_flyer_id: expect.stringMatching(/^ai-/) })
  })

  it("regenerates from a history card by reusing its previous prompt", async () => {
    const payload = {
      inputs: { basket_id: fullBasket.id, language: "en", paper_size: "A4" },
      result: { ...copy, hero_image_url: "data:image/png;base64,old-full" },
      fullBasket,
      generatedHeroPrompt: "old prompt",
    }
    localStorage.setItem(
      "alphenta_ai_lab_generated_heroes_v1",
      JSON.stringify([
        {
          id: "history-regenerate",
          prompt: "weekend grocery blast",
          language: "en",
          image_url: "data:image/jpeg;base64,old-thumb",
          palette_json: copy.palette,
          status: "generated",
          used_flyer_id: null,
          created_at: "2026-06-15T09:00:00.000Z",
        },
      ])
    )
    localStorage.setItem("alphenta_ai_lab_generated_hero_payload_history-regenerate", JSON.stringify(payload))
    mockSuccess("data:image/png;base64,new-full")
    render(<AILabPage />)

    fireEvent.click(screen.getByRole("button", { name: "Regenerate" }))

    await waitFor(() => expect(screen.getByTestId("ai-lab-prompt")).toHaveValue("weekend grocery blast"))
    await screen.findByTestId("ai-lab-generated-hero-preview")
    expect(fetch).toHaveBeenCalledWith(
      "/ai-lab/api",
      expect.objectContaining({
        body: expect.stringContaining('"promptHint":"weekend grocery blast"'),
      })
    )
    const cards = await screen.findAllByTestId("ai-lab-history-card")
    expect(cards).toHaveLength(2)
  })

  it("does not show Accepted or allow cooking until an accepted premium image has loaded", async () => {
    mockSuccess("data:image/png;base64,needs-load")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    const preview = await screen.findByTestId("ai-lab-generated-hero-preview")
    fireEvent.click(screen.getByTestId("use-ai-image"))

    expect(screen.queryByText("Accepted")).not.toBeInTheDocument()
    expect(screen.queryByTestId("ai-lab-cook-into-studio")).not.toBeInTheDocument()

    fireEvent.load(preview)

    expect(screen.getByText("Accepted")).toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-cook-into-studio")).toBeInTheDocument()
  })

  it("shows recovery UI and hides Accepted when a premium hero image fails to load", async () => {
    mockSuccess("https://example.com/broken-premium-hero.png")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    const preview = await screen.findByTestId("ai-lab-generated-hero-preview")
    fireEvent.click(screen.getByTestId("use-ai-image"))
    fireEvent.error(preview)

    expect(screen.queryByText("Accepted")).not.toBeInTheDocument()
    expect(screen.queryByTestId("ai-lab-cook-into-studio")).not.toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-hero-error")).toHaveTextContent(HERO_IMAGE_LOAD_ERROR)
    expect(screen.getByRole("button", { name: "Generate Hero Image" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Generate Another Version" })).not.toBeInTheDocument()
  })

  it("turning premium image off clears accepted AI preview state but keeps generated history", async () => {
    mockSuccess("data:image/png;base64,toggle-off-hero")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    const preview = await screen.findByTestId("ai-lab-generated-hero-preview")
    fireEvent.click(screen.getByTestId("use-ai-image"))
    fireEvent.load(preview)
    expect(screen.getByText("Accepted")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Generate Another Version" })).toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-history-card")).toBeInTheDocument()

    fireEvent.click(screen.getByTestId("ai-lab-image-toggle"))

    expect(screen.getByTestId("ai-lab-prompt")).toHaveValue("holi special offer")
    expect(screen.queryByText("Accepted")).not.toBeInTheDocument()
    expect(screen.queryByTestId("ai-lab-generated-hero-preview")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Generate Another Version" })).not.toBeInTheDocument()
    // Curated-hero-first: turning the AI beta off drops back to the auto-selected
    // curated hero (not an empty free-background placeholder).
    expect(screen.getByTestId("ai-lab-curated-hero-image")).toBeInTheDocument()
    expect(screen.getByTestId("ai-lab-history-card")).toBeInTheDocument()
  })

  it("premium off cooks with the curated hero (not a live AI image)", async () => {
    mockSuccess("https://example.com/free-background.png")
    render(<AILabPage />)
    fireEvent.click(screen.getByTestId("select-busicuit-basket"))

    fireEvent.click(screen.getByRole("button", { name: "Generate Preview" }))

    await waitFor(() => expect(fetch).toHaveBeenCalledOnce())
    await screen.findByTestId("ai-lab-cook-into-studio")
    expect(screen.queryByTestId("ai-lab-generated-hero-preview")).not.toBeInTheDocument()
    // The curated hero is the background on the AI-off path.
    expect(screen.getByTestId("ai-lab-curated-hero-image")).toBeInTheDocument()
    const body = JSON.parse(String(vi.mocked(fetch).mock.calls[0]?.[1]?.body))
    expect(body.generateImage).toBe(false)

    fireEvent.click(screen.getByTestId("ai-lab-cook-into-studio"))

    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/studio\/ai-/)))
    const [, payload] = writeAILabStudioHandoff.mock.calls[0]
    // Cooked flyer uses the curated hero image, never the raw free-background mock.
    expect(JSON.stringify(payload)).toContain("pollinations")
    expect(JSON.stringify(payload)).not.toContain("free-background.png")
    expect(JSON.stringify(payload)).not.toContain("toggle-off-hero")
  })

  it("keeps custom AI image generation OFF by default (curated-hero-first)", () => {
    render(<AILabPage />)
    fireEvent.click(screen.getByTestId("select-busicuit-basket"))

    expect(screen.getByTestId("ai-lab-image-toggle")).not.toBeChecked()
    // The default action is the curated/free preview, not a live AI image.
    expect(screen.getByRole("button", { name: "Generate Preview" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Generate Hero Image" })).not.toBeInTheDocument()
  })

  it("auto-selects the Snacks category and snack curated heroes for a biscuit basket", async () => {
    render(<AILabPage />)
    fireEvent.click(screen.getByTestId("select-busicuit-basket"))

    expect(screen.getByTestId("ai-lab-category-SNACKS")).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByTestId("ai-lab-category-DAILY_STAPLES")).toHaveAttribute("aria-pressed", "false")
    // At least one snack curated hero is offered and recommended.
    expect(await screen.findByTestId("ai-lab-curated-hero-snack-party-flash-sale")).toBeInTheDocument()
    expect(screen.queryByTestId("ai-lab-curated-hero-beauty-hygiene-premium-flash")).not.toBeInTheDocument()
  })

  it("cooks a curated hero into the editor preserving products and applying the curated palette", async () => {
    mockSuccess("https://example.com/free-background.png")
    render(<AILabPage />)
    fireEvent.click(screen.getByTestId("select-busicuit-basket"))

    fireEvent.click(screen.getByRole("button", { name: "Generate Preview" }))
    await screen.findByTestId("ai-lab-cook-into-studio")
    fireEvent.click(screen.getByTestId("ai-lab-cook-into-studio"))

    await waitFor(() => expect(push).toHaveBeenCalledWith(expect.stringMatching(/^\/studio\/ai-/)))
    const [, payload] = writeAILabStudioHandoff.mock.calls[0]
    const serialized = JSON.stringify(payload)
    // Basket products are preserved into the editor handoff.
    expect(serialized).toContain("Biscuit Pack 1")
    // The curated SNACKS palette is applied (footer bg differs from the API copy's #7F1D1D).
    expect(serialized).toContain("#78350F")
    // Grid + footer are app-rendered zones (not baked into the hero image).
    const zones = (payload as { zones?: { productGrid?: unknown; footer?: unknown } }).zones
    expect(zones?.productGrid).toBeTruthy()
    expect(zones?.footer).toBeTruthy()
  })

  it("offers a curated-hero escape hatch on the AI beta path", async () => {
    mockSuccess("data:image/png;base64,weak-ai-hero")
    selectBasketAndPremiumPrompt()

    fireEvent.click(screen.getByRole("button", { name: "Generate Hero Image" }))
    const preview = await screen.findByTestId("ai-lab-generated-hero-preview")
    fireEvent.load(preview)

    const useCurated = screen.getByTestId("ai-lab-use-curated-instead")
    expect(useCurated).toBeInTheDocument()
    fireEvent.click(useCurated)

    // Back on the curated path: AI toggle is off and curated options are shown again.
    expect(screen.getByTestId("ai-lab-image-toggle")).not.toBeChecked()
    expect(screen.getByTestId("ai-lab-curated-heroes")).toBeInTheDocument()
    expect(screen.queryByTestId("ai-lab-generated-hero-preview")).not.toBeInTheDocument()
  })
})
