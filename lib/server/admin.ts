// Server-only authorization for actions that mutate GLOBAL data shared across all
// tenants (e.g. a template's default palette). Ownership checks don't apply here —
// the row belongs to no single user — so we gate on an explicit allowlist of admin
// user ids supplied via the TEMPLATE_ADMIN_USER_IDS env var (comma-separated).
//
// If the env var is unset, NO user is an admin and global writes are refused. That
// is the safe default: a missing config can never accidentally grant access.
export function getTemplateAdminUserIds(): string[] {
  return (process.env.TEMPLATE_ADMIN_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
}

export function isTemplateAdmin(userId: string | null | undefined): boolean {
  if (!userId) return false
  return getTemplateAdminUserIds().includes(userId)
}
