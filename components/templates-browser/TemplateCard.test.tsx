import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { createElement } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { TemplateCard } from "@/components/templates-browser/TemplateCard"
import { sampleTemplates } from "@/lib/sample-templates"
import { invalidateAccountAccessCache } from "@/lib/billing/account-access"

const push = vi.fn()
const replace = vi.fn()
const activeAccount = {
  status: "active",
  canUseEditor: true,
  canExport: true,
  canDownload: true,
  canPreview: true,
  trialCreditsRemaining: 0,
  trialDaysRemaining: 0,
  lockoutCountdownDays: 0,
}

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
}))

describe("TemplateCard", () => {
  afterEach(() => {
    localStorage.clear()
    push.mockClear()
    replace.mockClear()
    invalidateAccountAccessCache()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("shows the template name and language badge without the description text", () => {
    render(createElement(TemplateCard, { template: sampleTemplates[0] }))

    expect(screen.getByRole("heading", { name: sampleTemplates[0].name })).toBeInTheDocument()
    expect(screen.getByText("English")).toBeInTheDocument()
    expect(screen.queryByText(sampleTemplates[0].description)).not.toBeInTheDocument()
  })

  it("swaps a missing local hero image to its Pollinations fallback", () => {
    const consoleInfo = vi.spyOn(console, "info").mockImplementation(() => {})
    const template = {
      ...sampleTemplates[0],
      slug: "local-only",
      name: "Local Only",
      hero_image_url: "/templates/hero/local-only.png",
      preview_image_url: "/templates/hero/local-only.png",
      hero_source: {
        kind: "local" as const,
        slug: "local-only",
        fallback: {
          kind: "pollinations" as const,
          prompt: "local only fallback hero",
          seed: 12345,
        },
      },
    }

    render(createElement(TemplateCard, { template }))

    const image = screen.getByRole("img", { name: "Local Only" }) as HTMLImageElement
    expect(decodeURIComponent(image.getAttribute("src") ?? "")).toContain("/templates/hero/local-only.png")

    fireEvent.error(image)

    expect(consoleInfo).toHaveBeenCalledWith(expect.stringContaining("local-only"))
    const fallbackSrc = decodeURIComponent(image.getAttribute("src") ?? "")
    expect(fallbackSrc).toContain("https://image.pollinations.ai/prompt/")
    expect(fallbackSrc).toContain("seed=12345")
  })

  it("shows a branded fallback (card stays selectable) when the Supabase image and slug fallback both fail", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://proj.supabase.co")
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(console, "warn").mockImplementation(() => {})
    const template = {
      ...sampleTemplates[0],
      slug: "supabase-only-deal",
      name: "Supabase Only Deal",
      is_supabase: true as const,
      hero_source: undefined,
      template_group_key: "supabase-only-deal",
      language: "en" as const,
      hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/db.png",
      preview_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/db.png",
    }

    render(createElement(TemplateCard, { template }))
    expect(screen.getByTestId("template-card")).toBeInTheDocument()

    const image = screen.getByRole("img", { name: "Supabase Only Deal" })
    fireEvent.error(image) // db url -> slug url (header-images/supabase-only-deal.png)
    fireEvent.error(screen.getByRole("img", { name: "Supabase Only Deal" })) // slug url fails -> branded fallback

    // Card stays mounted + selectable, image is replaced by the branded fallback.
    expect(screen.getByTestId("template-card")).toBeInTheDocument()
    expect(screen.getByTestId("template-image-fallback")).toBeInTheDocument()
    expect(screen.queryByRole("img", { name: "Supabase Only Deal" })).not.toBeInTheDocument()
    vi.unstubAllEnvs()
  })

  it("renders a Supabase preview before the local fallback on customer cards", () => {
    const previewUrl = "https://proj.supabase.co/storage/v1/object/public/header-images/v2-preview.png"
    const template = {
      ...sampleTemplates[0],
      slug: "preview-wins",
      name: "Preview Wins",
      is_supabase: true as const,
      hero_image_url: "/templates/hero/weekend-big-deals.png",
      preview_image_url: previewUrl,
      hero_source: {
        kind: "local" as const,
        slug: "weekend-big-deals",
      },
    }

    render(createElement(TemplateCard, { template, priority: true }))

    const image = screen.getByRole("img", { name: "Preview Wins" }) as HTMLImageElement
    const src = decodeURIComponent(image.getAttribute("src") ?? "")
    expect(src).toContain(previewUrl)
    expect(src).not.toContain("/templates/hero/weekend-big-deals.png")
  })

  it("prefers a Supabase row image over a generated thumbnail for reused local slugs", () => {
    const previewUrl = "https://proj.supabase.co/storage/v1/object/public/header-images-en/weekend-big-deals.png"
    const template = {
      ...sampleTemplates[0],
      is_supabase: true as const,
      hero_image_url: previewUrl,
      preview_image_url: previewUrl,
    }

    render(createElement(TemplateCard, { template, priority: true }))

    const image = screen.getByRole("img", { name: sampleTemplates[0].name }) as HTMLImageElement
    const src = decodeURIComponent(image.getAttribute("src") ?? "")
    expect(src).toContain(previewUrl)
    expect(src).not.toContain("/templates/thumbs/weekend-big-deals.webp")
  })

  it("falls back from a broken remote preview to the local hero before Pollinations", () => {
    vi.spyOn(console, "info").mockImplementation(() => {})
    const template = {
      ...sampleTemplates[0],
      slug: "remote-preview-local-fallback",
      name: "Remote Preview Local Fallback",
      hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/broken.png",
      preview_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/broken.png",
      hero_source: {
        kind: "local" as const,
        slug: "weekend-big-deals",
        fallback: {
          kind: "pollinations" as const,
          prompt: "pollinations should be last",
          seed: 12345,
        },
      },
    }

    render(createElement(TemplateCard, { template, priority: true }))

    const image = screen.getByRole("img", { name: "Remote Preview Local Fallback" }) as HTMLImageElement
    fireEvent.error(image)

    const fallbackSrc = decodeURIComponent(image.getAttribute("src") ?? "")
    expect(fallbackSrc).toContain("/templates/hero/weekend-big-deals.png")
    expect(fallbackSrc).not.toContain("image.pollinations.ai")
  })

  it("records broken template image URLs when a card falls back", () => {
    vi.spyOn(console, "info").mockImplementation(() => {})
    const template = {
      ...sampleTemplates[0],
      slug: "broken-preview-diagnostic",
      name: "Broken Preview Diagnostic",
      hero_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/broken-hero.png",
      preview_image_url: "https://proj.supabase.co/storage/v1/object/public/header-images/broken-preview.png",
      hero_source: {
        kind: "local" as const,
        slug: "weekend-big-deals",
      },
    }

    render(createElement(TemplateCard, { template, priority: true }))

    fireEvent.error(screen.getByRole("img", { name: "Broken Preview Diagnostic" }))

    const recorded = JSON.parse(localStorage.getItem("template_broken_image_urls_v1") ?? "[]")
    expect(recorded).toEqual([
      expect.objectContaining({
        slug: "broken-preview-diagnostic",
        url: "https://proj.supabase.co/storage/v1/object/public/header-images/broken-preview.png",
        reason: "template-card-image-error",
      }),
    ])
  })

  it("shows a branded loading visual immediately when opening a template", () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => activeAccount })
      .mockResolvedValueOnce({ ok: false }))
    render(createElement(TemplateCard, { template: sampleTemplates[0] }))

    fireEvent.click(screen.getByTestId("template-card"))

    expect(screen.getByTestId("template-opening-loader")).toBeInTheDocument()
    expect(screen.getByText("Opening template...")).toBeInTheDocument()
    expect(screen.getByRole("status")).toBeInTheDocument()
  })

  it("routes to the slug immediately while creating a real flyer row in parallel", async () => {
    let resolveAccount: (value: { ok: boolean; json: () => Promise<typeof activeAccount> }) => void = () => undefined
    const accountPromise = new Promise<{ ok: boolean; json: () => Promise<typeof activeAccount> }>((resolve) => {
      resolveAccount = resolve
    })
    let resolveCreate: (value: { ok: boolean; json: () => Promise<{ flyerId: string }> }) => void = () => undefined
    const createPromise = new Promise<{ ok: boolean; json: () => Promise<{ flyerId: string }> }>((resolve) => {
      resolveCreate = resolve
    })
    const fetchMock = vi.fn()
      .mockReturnValueOnce(accountPromise)
      .mockReturnValueOnce(createPromise)
    vi.stubGlobal("fetch", fetchMock)
    render(createElement(TemplateCard, { template: sampleTemplates[0] }))

    const card = screen.getByTestId("template-card")

    expect(card).toHaveAttribute("href", `/studio/${sampleTemplates[0].slug}`)

    fireEvent.click(card)

    expect(push).toHaveBeenCalledWith(`/studio/${sampleTemplates[0].slug}`)
    expect(fetchMock).not.toHaveBeenCalledWith("/api/flyers/create", expect.anything())

    resolveAccount({ ok: true, json: async () => activeAccount })

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/flyers/create", expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ templateSlug: sampleTemplates[0].slug, title: sampleTemplates[0].name }),
      }))
    )
    expect(replace).not.toHaveBeenCalled()

    resolveCreate({ ok: true, json: async () => ({ flyerId: "11111111-1111-4111-8111-111111111111" }) })

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/studio/11111111-1111-4111-8111-111111111111"))
  })

  it("falls back to the template slug when creating a flyer row is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => activeAccount })
      .mockResolvedValueOnce({ ok: false }))
    render(createElement(TemplateCard, { template: sampleTemplates[0] }))

    fireEvent.click(screen.getByTestId("template-card"))

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/studio/${sampleTemplates[0].slug}`))
  })

  it("keeps modified/new-tab clicks on the normal slug href", () => {
    render(createElement(TemplateCard, { template: sampleTemplates[0] }))

    fireEvent.click(screen.getByTestId("template-card"), { ctrlKey: true })

    expect(push).not.toHaveBeenCalled()
  })

  it("keeps the href pointing to the template slug for browser affordances", () => {
    render(createElement(TemplateCard, { template: sampleTemplates[0] }))

    expect(screen.getByTestId("template-card")).toHaveAttribute("href", `/studio/${sampleTemplates[0].slug}`)
  })

  it("does not skip fallback routing if the create request throws", async () => {
    vi.stubGlobal("fetch", vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => activeAccount })
      .mockRejectedValueOnce(new Error("offline")))
    render(createElement(TemplateCard, { template: sampleTemplates[0] }))

    fireEvent.click(screen.getByTestId("template-card"))

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/studio/${sampleTemplates[0].slug}`))
  })
})
