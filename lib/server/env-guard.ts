// Hard production gate for the dev-preview auth bypass.
//
// NEXT_PUBLIC_DEV_PREVIEW=1 intentionally bypasses Supabase auth (mock client in
// `lib/supabase/server.ts`, and several API routes skip the auth check). That is
// safe locally for Playwright/dev QA, but catastrophic in production: anyone could
// act as an authenticated user. This guard makes a misconfigured production deploy
// fail loudly and immediately instead of silently shipping an auth-bypassed app.
//
// It is invoked from:
//   - `getServerSupabase()` (covers every server data-access path), and
//   - `instrumentation.ts` `register()` (fails fast at server startup).
export function isDevPreview(): boolean {
  return process.env.NEXT_PUBLIC_DEV_PREVIEW === "1"
}

export function assertDevPreviewDisabledInProduction(): void {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_DEV_PREVIEW === "1") {
    throw new Error(
      "FATAL: NEXT_PUBLIC_DEV_PREVIEW=1 is set in a production build. This bypasses " +
        "authentication and must never run in production. Unset NEXT_PUBLIC_DEV_PREVIEW " +
        "(and any NEXT_PUBLIC_DEV_PREVIEW build arg) in the production environment."
    )
  }
}
