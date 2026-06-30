import { render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import AppLayout from "@/app/(app)/layout"

const redirectMock = vi.hoisted(() => vi.fn((path: string) => {
  throw new Error(`redirect:${path}`)
}))
const getServerSupabaseMock = vi.hoisted(() => vi.fn())
const resolveAccountAccessMock = vi.hoisted(() => vi.fn())

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}))

vi.mock("@/lib/supabase/server", () => ({
  getServerSupabase: getServerSupabaseMock,
}))

vi.mock("@/lib/server/account-gate", () => ({
  resolveAccountAccess: resolveAccountAccessMock,
}))

vi.mock("@/components/app/AppNav", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => <div data-testid="app-shell">{children}</div>,
}))

vi.mock("@/components/app/PageTransition", () => ({
  PageTransition: ({ children }: { children: React.ReactNode }) => <div data-testid="page-transition">{children}</div>,
}))

vi.mock("@/components/app/TrialBanner", () => ({
  TrialBanner: ({ initialAccess }: { initialAccess: unknown }) => (
    <div data-testid="trial-banner">{initialAccess === null ? "no-account-access" : "has-account-access"}</div>
  ),
}))

describe("AppLayout auth hardening", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_DEV_PREVIEW", "")
    redirectMock.mockClear()
    getServerSupabaseMock.mockReset()
    resolveAccountAccessMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("redirects to login when Supabase getSession fails", async () => {
    const error = new Error("supabase unavailable")
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined)
    getServerSupabaseMock.mockResolvedValue({
      auth: {
        getSession: vi.fn().mockRejectedValue(error),
      },
    })

    await expect(AppLayout({ children: <div /> })).rejects.toThrow("redirect:/login")

    expect(consoleError).toHaveBeenCalledWith("[AppLayout] getSession failed", error)
    expect(redirectMock).toHaveBeenCalledWith("/login")
  })

  it("continues with null account access when resolveAccountAccess fails", async () => {
    const error = new Error("account lookup failed")
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined)
    getServerSupabaseMock.mockResolvedValue({
      auth: {
        getSession: vi.fn().mockResolvedValue({
          data: {
            session: {
              user: {
                id: "user-1",
                email: "owner@example.com",
              },
            },
          },
        }),
      },
    })
    resolveAccountAccessMock.mockRejectedValue(error)

    const ui = await AppLayout({ children: <div data-testid="protected-page" /> })
    render(ui)

    expect(screen.getByTestId("protected-page")).toBeInTheDocument()
    expect(screen.getByTestId("trial-banner")).toHaveTextContent("no-account-access")
    expect(consoleError).toHaveBeenCalledWith("[AppLayout] resolveAccountAccess failed", error)
  })
})
