import { NextResponse } from "next/server"
import type { SupabaseClient } from "@supabase/supabase-js"

import { consumeTrialCredit } from "@/lib/credits"
import { withNoStore } from "@/lib/server/cache-control"
import { withLogging } from "@/lib/server/logger"
import { readJsonWithLimit, requireAuth } from "@/lib/server/request-guards"

const MAX_TRIAL_BODY_CHARS = 8 * 1024

type TrialCreditBody = {
  templateId?: unknown
  templateSlug?: unknown
}

async function resolveTemplateId(
  supabase: SupabaseClient,
  body: TrialCreditBody
) {
  if (typeof body.templateId === "string" && body.templateId.trim()) return body.templateId.trim()
  if (typeof body.templateSlug !== "string" || !body.templateSlug.trim()) return null

  const { data: template, error } = await supabase
    .from("templates")
    .select("id")
    .eq("slug", body.templateSlug.trim())
    .maybeSingle()

  if (error || !template?.id) return null
  return String(template.id)
}

// Consumes one trial template credit at first open; repeat opens are idempotent.
async function useTrialCredit(request: Request) {
  const auth = await requireAuth()
  if (!auth.ok) return auth.response

  const parsed = await readJsonWithLimit<TrialCreditBody>(request, MAX_TRIAL_BODY_CHARS)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status })

  const templateId = await resolveTemplateId(auth.supabase, parsed.data)
  if (!templateId) return NextResponse.json({ error: "templateId or templateSlug is required" }, { status: 400 })

  const result = await consumeTrialCredit(auth.supabase, auth.user.id, templateId)
  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : 403
    const error =
      result.reason === "trial_exhausted"
        ? "Trial credits used up. Upgrade to continue."
        : result.reason === "trial_expired"
          ? "Your trial has expired. Upgrade or switch to Free plan to continue."
          : result.reason === "account_blocked"
            ? "Your account cannot use the editor right now."
            : "Trial access is not available for this account."

    return NextResponse.json({ error, reason: result.reason, state: result.state }, { status })
  }

  return NextResponse.json({
    success: true,
    alreadyUsed: result.alreadyUsed,
    trialCreditsRemaining: result.state.trialCreditsRemaining,
    state: result.state,
  })
}

export const POST = withLogging(withNoStore(useTrialCredit))
