import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AI_IMAGE_GENERATION_ERROR, generateHeroImage } from "@/lib/ai-lab/ai-provider"
import { generateHeroImage as generateFreeHeroImage, generateHeroImageNanoBanana } from "@/lib/ai-lab/gemini-client"

vi.mock("@/lib/ai-lab/gemini-client", () => ({
  generateFlyerCopy: vi.fn(),
  generateHeroImage: vi.fn(),
  generateHeroImageNanoBanana: vi.fn(),
}))

vi.mock("@/lib/ai-lab/openai-client", () => ({
  generateFlyerCopyOpenAI: vi.fn(),
  openAIConfigured: vi.fn(() => false),
}))

describe("AI Lab image provider", () => {
  beforeEach(() => {
    vi.mocked(generateFreeHeroImage).mockResolvedValue("https://image.pollinations.ai/prompt/free")
    vi.mocked(generateHeroImageNanoBanana).mockResolvedValue("data:image/png;base64,hero")
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("calls the paid image provider when an opted-in Pro user is on the standard tier", async () => {
    await expect(generateHeroImage("weekend biscuit hero", { tier: "standard", allowAIImage: true })).resolves.toBe("data:image/png;base64,hero")

    expect(generateHeroImageNanoBanana).toHaveBeenCalledWith("weekend biscuit hero")
    expect(generateFreeHeroImage).not.toHaveBeenCalled()
  })

  it("throws a clear error instead of falling back when an explicitly requested AI image fails", async () => {
    vi.mocked(generateHeroImageNanoBanana).mockResolvedValueOnce(null)

    await expect(generateHeroImage("weekend biscuit hero", { tier: "standard", allowAIImage: true })).rejects.toThrow(AI_IMAGE_GENERATION_ERROR)

    expect(generateFreeHeroImage).not.toHaveBeenCalled()
  })

  it("uses the free hero path when the user did not request an AI image", async () => {
    await expect(generateHeroImage("weekend biscuit hero", { tier: "standard", allowAIImage: false })).resolves.toBe("https://image.pollinations.ai/prompt/free")

    expect(generateHeroImageNanoBanana).not.toHaveBeenCalled()
    expect(generateFreeHeroImage).toHaveBeenCalledWith("weekend biscuit hero")
  })
})
