export const UNLIMITED_DEMO_ACCOUNT_EMAIL = "demo@shelfsnap.app"

export function normalizeAccountEmail(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim().toLowerCase() : null
}

export function isUnlimitedDemoAccount(email: unknown) {
  return normalizeAccountEmail(email) === UNLIMITED_DEMO_ACCOUNT_EMAIL
}
