// Next.js startup hook (requires experimental.instrumentationHook in next.config).
// Runs once when the server boots, on both the Node.js and Edge runtimes.
export async function register() {
  const { assertDevPreviewDisabledInProduction } = await import("@/lib/server/env-guard")
  // Fail fast at boot if a production deploy still has the dev-preview auth bypass on.
  assertDevPreviewDisabledInProduction()
}
