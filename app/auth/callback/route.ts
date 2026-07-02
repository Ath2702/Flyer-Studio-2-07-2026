import { NextResponse } from "next/server";
import { withNoStore } from "@/lib/server/cache-control";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getServerSupabase } from "@/lib/supabase/server";

const isDev = process.env.NODE_ENV !== "production";
function devError(...args: unknown[]) {
  if (isDev) console.error(...args);
}

type SignupSource = "direct" | "social" | "onsite";

function normalizeSignupSource(value: string | null): SignupSource {
  if (value === "social" || value === "onsite") return value;
  return "direct";
}

function sourceFromNext(next: string, origin: string) {
  try {
    return new URL(next, origin).searchParams.get("source");
  } catch {
    return null;
  }
}

function userDisplayName(user: { email?: string | null; user_metadata?: Record<string, unknown> | null }) {
  const fullName = user.user_metadata?.full_name;
  if (typeof fullName === "string" && fullName.trim()) return fullName.trim();
  return user.email?.split("@")[0] || "My Store";
}

// Fire-and-forget admin notification for onsite signups. Runs after the redirect
// resolves so it never blocks the user waiting for Google login to complete.
function queueAdminNotification(input: {
  storeId: string;
  userEmail: string | null;
  userName: string;
  signupSource: SignupSource;
}) {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  void admin
    .from("admin_notifications")
    .insert({
      type: "signup_approval_request",
      store_id: input.storeId,
      user_email: input.userEmail,
      user_name: input.userName,
      metadata: { signup_source: input.signupSource },
    })
    .then(({ error }) => {
      if (error) devError("[Auth Callback] admin notification insert failed");
    });
}

// OAuth code exchange + session-bearing redirects — never cache.
async function handleAuthCallback(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/onboarding";
  const signupSource = normalizeSignupSource(searchParams.get("source") ?? sourceFromNext(next, origin));

  const errorParam = searchParams.get("error");
  const errorDesc = searchParams.get("error_description");

  if (errorParam) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(errorDesc || errorParam)}`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("Sign-in failed. Please try again.")}`);
  }

  const supabase = await getServerSupabase();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("Sign-in unavailable. Please try again.")}`);
  }

  // exchangeCodeForSession returns the user directly — skip the extra getUser() round-trip.
  const { data: exchangeData, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError || !exchangeData?.user) {
    devError("[Auth Callback] Code exchange failed:", exchangeError?.message, exchangeError);
    const debugMsg = isDev && exchangeError?.message
      ? `Sign-in failed: ${exchangeError.message}`
      : "Sign-in failed. Please try again.";
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(debugMsg)}`);
  }

  const user = exchangeData.user;
  const displayName = userDisplayName(user);

  // Single RPC replaces select + insert + select. Returns the store id and whether
  // onboarding is already complete, so we can route straight to the right screen.
  const { data: state, error: rpcError } = await supabase
    .rpc("ensure_store_and_onboarding_state", {
      p_user: user.id,
      p_display_name: displayName,
      p_signup_source: signupSource,
    })
    .maybeSingle();

  if (rpcError || !state) {
    devError("[Auth Callback] ensure_store RPC failed.");
    // Session is set; degrade gracefully to onboarding rather than logging the user out.
    return NextResponse.redirect(`${origin}/onboarding`);
  }

  const { store_id, onboarding_complete } = state as { store_id: string; onboarding_complete: boolean };

  if (signupSource === "onsite" && !onboarding_complete) {
    queueAdminNotification({
      storeId: store_id,
      userEmail: user.email ?? null,
      userName: displayName,
      signupSource,
    });
  }

  // Returning users skip onboarding entirely. Honor an explicit ?next=... only when
  // onboarding is complete; otherwise the layout gate would just bounce them back.
  const destination = onboarding_complete
    ? next && next.startsWith("/") && next !== "/onboarding"
      ? next
      : "/templates"
    : "/onboarding";

  return NextResponse.redirect(`${origin}${destination}`);
}

export const GET = withNoStore(handleAuthCallback);
