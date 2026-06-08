# AUTH POLISH PROMPT — rebuild login + signup to look like a real product

Paste this into Codex CLI as a single task. **Scope is strictly the auth pages.** Do not touch any other part of the app.

---

## CONTEXT

The current `/login` and `/signup` pages are visually broken:
- Logo block crashes into the "Login" heading (no spacing/layout structure)
- Form labels stack right above inputs with no breathing room
- Empty inputs have no placeholders so users don't know what to type
- Page is just a centered card on a flat gray background — no personality
- Nothing visually communicates "supermarket flyer studio"

Rebuild both pages with a split-screen design that looks like a real SaaS product targeting Indian supermarket owners.

**Do NOT add Google auth or any social login.** Email + password only for now. That comes in the final ship pass.

---

## DESIGN DIRECTION

**Split-screen layout** (desktop ≥ 1024px):
- **LEFT 50%** — branded marketing panel with Alphenta red gradient + floating mockup flyer cards + product imagery. Communicates what the app does at a glance.
- **RIGHT 50%** — clean white form panel with proper hierarchy, generous spacing, friendly copy.

**Mobile / tablet (< 1024px):** stack — small branded hero at top (200px tall), full form below.

---

## FILES TO REBUILD

### 1. `app/(auth)/layout.tsx` — shared auth shell

Create this if it doesn't exist. Replaces any auth-specific layout wrapper.

```tsx
import type { ReactNode } from "react";
import { AuthShowcase } from "@/components/auth/AuthShowcase";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2 bg-background">
      <AuthShowcase />
      <main className="flex items-center justify-center px-6 py-10 lg:px-12">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}
```

### 2. `components/auth/AuthShowcase.tsx` — the left branded panel

A self-contained component. Desktop only (`hidden lg:flex`). Mobile shows a thin hero strip instead.

Structure:
- Full-height, `bg-gradient-to-br from-[#C8102E] via-[#ED1648] to-[#FF3A6C]`, white text, generous padding
- Top: Alphenta logo (small white-on-transparent) + "Alphenta Flyer Studio" wordmark
- Middle: bold tagline + subhead — see copy below
- Three rotated/offset CSS-only "mockup flyer cards" that float in the lower half of the panel. Each card is a small rectangle with a colored gradient background, a fake product image (use solid color circle or emoji placeholder), and a price tag (`₹45`, `₹65`, `₹120`). Slight `rotate-[-6deg]`, `rotate-[3deg]`, `rotate-[8deg]` with overlapping positions and drop shadows.
- Bottom: a one-line testimonial-style quote and a tiny "trusted by 12+ supermarkets" caption

Copy to use exactly:
- Tagline (h1, `font-black text-4xl xl:text-5xl leading-tight`): **"Flyers your customers will actually open."**
- Subhead (`text-lg text-white/85 mt-4 max-w-sm`): "Make WhatsApp-ready and print-ready supermarket flyers in under 5 minutes. Built for kirana stores, hypermarkets, and grocery chains."
- Quote (italic, `text-sm text-white/80`): "We made our weekend sale flyer in 4 minutes flat. Used to take 45 in Canva." — Rakesh, Daily Mart
- Footer caption (`text-xs text-white/60 mt-2`): "Used by 12+ supermarkets across India"

Use only CSS for the floating cards — no real images, no external assets. Sample card markup:

```tsx
<div className="absolute bottom-12 left-12 w-44 rotate-[-6deg] rounded-xl bg-white shadow-2xl p-3 text-foreground">
  <div className="h-20 rounded-lg bg-gradient-to-br from-amber-200 to-orange-300 flex items-center justify-center">
    <span className="text-3xl">🥛</span>
  </div>
  <div className="mt-2 text-xs font-semibold">Amul Gold Milk</div>
  <div className="flex items-baseline gap-1 mt-1">
    <span className="text-[10px] line-through text-muted-foreground">₹70</span>
    <span className="text-lg font-black text-[#ED1648]">₹65</span>
  </div>
</div>
```

Create three such cards with different products (milk 🥛, tomato 🍅, oil 🫒 or chips 🥨) and stagger their positions.

Add subtle background decoration: a couple of `radial-gradient` blobs or a dotted overlay for texture. Don't overdo it.

### 3. `app/(auth)/login/page.tsx` — login form

Replace contents entirely with:

```tsx
import Link from "next/link";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  return (
    <div className="space-y-8">
      <AuthHeader
        eyebrow="Welcome back"
        title="Sign in to your store"
        subtitle="Pick up where you left off."
      />
      <LoginForm />
      <p className="text-sm text-muted-foreground text-center">
        New to Alphenta Flyer Studio?{" "}
        <Link href="/signup" className="font-semibold text-primary hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
```

### 4. `app/(auth)/signup/page.tsx` — signup form

```tsx
import Link from "next/link";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { SignupForm } from "@/components/auth/SignupForm";

export default function SignupPage() {
  return (
    <div className="space-y-8">
      <AuthHeader
        eyebrow="Get started in 60 seconds"
        title="Create your store"
        subtitle="No card needed. Make your first flyer today."
      />
      <SignupForm />
      <p className="text-sm text-muted-foreground text-center">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
```

### 5. `components/auth/AuthHeader.tsx`

```tsx
interface Props { eyebrow: string; title: string; subtitle: string }
export function AuthHeader({ eyebrow, title, subtitle }: Props) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
      <h1 className="text-3xl font-black tracking-tight">{title}</h1>
      <p className="text-base text-muted-foreground">{subtitle}</p>
    </div>
  );
}
```

Note: there is no logo inside the AuthHeader anymore. The logo lives only in the left showcase panel on desktop, and in the mobile hero strip on mobile. This kills the overlap bug.

### 6. `components/auth/LoginForm.tsx`

Client component using `react-hook-form` + `zod`. Two fields, one button. Real input styling:

```tsx
"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useState } from "react";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "At least 6 characters"),
});
type Values = z.infer<typeof schema>;

export function LoginForm() {
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
  });

  async function onSubmit(_values: Values) {
    setSubmitting(true);
    // No backend yet — simulate then redirect
    await new Promise(r => setTimeout(r, 600));
    window.location.href = "/templates";
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          placeholder="you@yourstore.com"
          autoComplete="email"
          className="h-12 text-base"
          {...register("email")}
        />
        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Password</Label>
          <Link href="/forgot-password" className="text-xs text-muted-foreground hover:text-primary">
            Forgot password?
          </Link>
        </div>
        <Input
          id="password"
          type="password"
          placeholder="••••••••"
          autoComplete="current-password"
          className="h-12 text-base"
          {...register("password")}
        />
        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
      </div>

      <Button type="submit" className="w-full h-12 text-base font-semibold" disabled={submitting}>
        {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Sign in
      </Button>
    </form>
  );
}
```

### 7. `components/auth/SignupForm.tsx`

Same structure as LoginForm, with three fields: Store Name, Email, Password. Plus a small checkbox "Pre-fill 12 sample products so I can explore" (default checked, persisted to localStorage for now since no backend). Button label "Create my store".

Validation:
- storeName: min 2 chars, max 80
- email: valid email
- password: min 8 chars, mention "at least 8 characters" in placeholder

Submit just navigates to `/templates?welcome=1` for now (backend wiring deferred to SHIP-PROMPT).

### 8. `app/(auth)/forgot-password/page.tsx`

Build it using the same AuthHeader + a single-field form (email). On submit, show a static success state: "If an account exists for that email, we've sent a reset link." with a "Back to sign in" link. No backend hookup — that's deferred.

### 9. Mobile hero (inside `AuthShowcase` or new `MobileAuthHero`)

For viewports below `lg` (1024px), instead of the full split-screen showcase, render a 200px-tall hero strip at the top of the auth page:
- Same red gradient bg
- Centered: small logo + "Alphenta Flyer Studio" wordmark + one-line tagline "Flyers in 5 minutes."
- Form sits below, full width with side padding

Easiest implementation: in `AuthShowcase`, render the full panel inside `<aside className="hidden lg:flex relative bg-gradient... p-12 flex-col">…</aside>` and additionally render a `<header className="lg:hidden h-48 bg-gradient... text-white flex flex-col items-center justify-center px-6">…</header>` above the form on mobile. The auth `layout.tsx` should place the mobile header above the `<main>` on small viewports.

---

## STYLING RULES — do these everywhere in auth

- All inputs: `h-12 text-base` (bigger than default — touch-friendly)
- All labels: `text-sm font-medium`
- All buttons: `h-12 text-base font-semibold`
- Spacing between form fields: `space-y-5`
- Spacing between major sections: `space-y-8`
- Error messages: `text-sm text-destructive` directly under the input
- Focus rings: rely on shadcn defaults (already wired to `--ring`)
- No double labels. No labels that overlap inputs. Verify each field has exactly ONE label.

---

## ACCEPTANCE CRITERIA

1. `/login` and `/signup` both render a desktop split-screen at ≥ 1024px width: left red gradient with 3 floating product cards + tagline, right white form area.
2. Below 1024px, both pages render with a red gradient hero strip at top and the form below — no horizontal scroll.
3. No element overlaps any other (no logo crashing into title).
4. Every input has: visible label above, placeholder text inside, proper height (h-12).
5. Form validates inline using zod — typing an invalid email shows "Enter a valid email" under the field on submit.
6. Submit button shows spinner while submitting (uses simulated delay for now).
7. Signup form includes Store Name field and the "pre-fill demo products" checkbox.
8. `/forgot-password` exists and shows a single-field form with success state.
9. Switching between Login ↔ Signup via the bottom link works.
10. No Google / social auth buttons anywhere.
11. The left showcase panel includes Alphenta logo, tagline, 3 mockup product cards, quote, "Used by 12+ supermarkets" caption — all rendered in CSS, no external images.
12. `npm run build` succeeds with zero errors.

---

## PROCESS RULES

- Touch only files listed in this prompt. Do not modify pages outside `app/(auth)/`, `components/auth/`, or `app/(auth)/layout.tsx`.
- Commit once with message: `feat(auth): split-screen auth pages with brand showcase`.
- After done, output a short summary: "Auth pages rebuilt: login, signup, forgot-password + AuthShowcase + AuthHeader + LoginForm + SignupForm."

Ship it.
