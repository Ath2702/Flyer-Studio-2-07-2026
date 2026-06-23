// Feature flags — turn features on/off across the whole app from one place.
//
// AI Lab is hidden from the public until it's production-ready: the menu link is
// hidden, the /ai-lab page shows a "Coming soon" message, and the /ai-lab API
// refuses requests.
//
// HOW TO RE-ENABLE / TEST IT YOURSELF:
//   Set ONE environment variable:  NEXT_PUBLIC_AI_LAB_ENABLED=1
//   - locally: add it to shelfsnap/.env.local
//   - deployed site: add it in your host's environment settings (e.g. Vercel)
//   Then restart the app. Remove it (or set 0) to hide AI Lab again.
//
// Read at call time (not cached) so tests and per-request env work correctly.
export function isAILabEnabled(): boolean {
  return process.env.NEXT_PUBLIC_AI_LAB_ENABLED === "1"
}
