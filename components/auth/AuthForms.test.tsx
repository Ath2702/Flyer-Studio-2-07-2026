import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { LoginForm } from "@/components/auth/LoginForm"
import { SignupForm } from "@/components/auth/SignupForm"
import { getBrowserSupabase } from "@/lib/supabase/client"

vi.mock("@/lib/supabase/client", () => ({
  getBrowserSupabase: vi.fn(),
}))

describe("auth forms (Google-only)", () => {
  beforeEach(() => {
    vi.mocked(getBrowserSupabase).mockReset()
    localStorage.clear()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("shows a connection error when Supabase client cannot be created (login)", async () => {
    vi.mocked(getBrowserSupabase).mockReturnValue(null)

    render(<LoginForm />)
    fireEvent.click(screen.getByTestId("google-signin"))

    expect(await screen.findByText("Connection error. Please refresh and try again.")).toBeInTheDocument()
  })

  it("calls Google OAuth on login", async () => {
    const signInWithOAuth = vi.fn(async () => ({ data: { url: "https://accounts.google.com/…" }, error: null }))
    vi.mocked(getBrowserSupabase).mockReturnValue({ auth: { signInWithOAuth } } as never)

    render(<LoginForm />)
    fireEvent.click(screen.getByTestId("google-signin"))

    await waitFor(() => {
      expect(signInWithOAuth).toHaveBeenCalledWith(expect.objectContaining({
        provider: "google",
        options: expect.objectContaining({
          redirectTo: expect.stringContaining("/auth/callback"),
          queryParams: expect.objectContaining({ prompt: "select_account" }),
        }),
      }))
    })
  })

  it("shows a connection error when Supabase client cannot be created (signup)", async () => {
    vi.mocked(getBrowserSupabase).mockReturnValue(null)

    render(<SignupForm />)
    fireEvent.click(screen.getByTestId("google-signup"))

    expect(await screen.findByText("Connection error. Please refresh and try again.")).toBeInTheDocument()
  })

  it("calls Google OAuth on signup with source=social", async () => {
    const signInWithOAuth = vi.fn(async () => ({ data: { url: "https://accounts.google.com/…" }, error: null }))
    vi.mocked(getBrowserSupabase).mockReturnValue({ auth: { signInWithOAuth } } as never)

    render(<SignupForm />)
    fireEvent.click(screen.getByTestId("google-signup"))

    await waitFor(() => {
      expect(signInWithOAuth).toHaveBeenCalledTimes(1)
      const firstCall = (signInWithOAuth.mock.calls as unknown as Array<[{ options: { redirectTo: string } }]>)[0]
      expect(firstCall[0].options.redirectTo).toMatch(/source=social/)
    })
  })
})
