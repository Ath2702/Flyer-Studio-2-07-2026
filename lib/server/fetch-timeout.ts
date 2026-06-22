// Wrap fetch with an AbortController timeout so a slow/hung paid external provider
// (remove.bg, Gemini, Pollinations, etc.) can't tie up a server request handler
// indefinitely. On timeout the underlying fetch rejects with an AbortError, which
// each caller already handles (graceful null/5xx). Edge- and Node-runtime safe.
export const DEFAULT_EXTERNAL_TIMEOUT_MS = 25_000

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_EXTERNAL_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}
