import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { LoginForm } from "@/components/auth/LoginForm"
import { SignupForm } from "@/components/auth/SignupForm"
import { getBrowserSupabase } from "@/lib/supabase/client"

vi.mock("@/lib/supabase/client", () => ({
  getBrowserSupabase: vi.fn(),
}))

let restoreLocation: (() => void) | null = null

function mockLocationHref() {
  restoreLocation?.()
  const originalLocation = window.location
  let href = "http://localhost/"

  Object.defineProperty(window, "location", {
    configurable: true,
    value: {
      get href() {
        return href
      },
      set href(value: string) {
        href = value
      },
    },
  })

  restoreLocation = () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    })
    restoreLocation = null
  }

  return restoreLocation
}

describe("auth forms", () => {
  beforeEach(() => {
    vi.mocked(getBrowserSupabase).mockReset()
    localStorage.clear()
  })

  afterEach(() => {
    restoreLocation?.()
  })

  it("shows a connection error when login cannot create a Supabase client", async () => {
    const restoreLocation = mockLocationHref()
    vi.mocked(getBrowserSupabase).mockReturnValue(null)

    render(<LoginForm />)

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "owner@example.com" } })
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } })
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }))

    expect(await screen.findByText("Connection error. Please refresh and try again.")).toBeInTheDocument()
    expect(window.location.href).toBe("http://localhost/")

    restoreLocation()
  })

  it("signs in with Supabase and redirects to templates", async () => {
    const restoreLocation = mockLocationHref()
    const signInWithPassword = vi.fn(async () => ({ error: null }))
    vi.mocked(getBrowserSupabase).mockReturnValue({
      auth: { signInWithPassword },
    } as never)

    render(<LoginForm />)

    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "owner@example.com" } })
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } })
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }))

    await waitFor(() => {
      expect(signInWithPassword).toHaveBeenCalledWith({
        email: "owner@example.com",
        password: "password123",
      })
      expect(window.location.href).toBe("/templates")
    })

    restoreLocation()
  })

  it("signs up, creates the store row, keeps the local fallback, and shows confirmation", async () => {
    const restoreLocation = mockLocationHref()
    const signUp = vi.fn(async () => ({ data: { user: { id: "user-1" } }, error: null }))
    const insert = vi.fn(async () => ({ error: null }))
    const from = vi.fn(() => ({ insert }))

    vi.mocked(getBrowserSupabase).mockReturnValue({
      auth: { signUp },
      from,
    } as never)

    render(<SignupForm />)

    fireEvent.change(screen.getByLabelText("Store Name"), { target: { value: "Signup Mart" } })
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "owner@example.com" } })
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } })
    fireEvent.click(screen.getByRole("button", { name: /create my store/i }))

    await waitFor(() => {
      expect(signUp).toHaveBeenCalledWith({
        email: "owner@example.com",
        password: "password123",
      })
      expect(from).toHaveBeenCalledWith("stores")
      expect(insert).toHaveBeenCalledWith(expect.objectContaining({
        owner_id: "user-1",
        name: "Signup Mart",
        currency: "INR",
        price_code: "MRP",
        default_paper_size: "A4",
        default_language: "en",
        brand_primary_color: "#ED1648",
        brand_accent_color: "#FFD700",
        signup_source: "direct",
        account_status: "approved",
        trial_credits_total: 3,
        trial_credits_used: 0,
        trial_started_at: expect.any(String),
        trial_expires_at: expect.any(String),
        approved_at: expect.any(String),
      }))
      expect(JSON.parse(localStorage.getItem("shelfsnap_store_profile_v1") ?? "{}")).toMatchObject({
        name: "Signup Mart",
        email: "owner@example.com",
      })
      expect(screen.getByText("Account created!")).toBeInTheDocument()
      expect(screen.getByText("owner@example.com")).toBeInTheDocument()
      expect(screen.getByRole("link", { name: "sign in" })).toHaveAttribute("href", "/login")
      expect(window.location.href).toBe("http://localhost/")
    })

    restoreLocation()
  })
})
