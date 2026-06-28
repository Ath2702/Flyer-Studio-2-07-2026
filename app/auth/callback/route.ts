import { NextResponse } from "next/server";
import { withNoStore } from "@/lib/server/cache-control";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getServerSupabase } from "@/lib/supabase/server";

// Keep production logs free of PII (user email) and raw provider/OAuth detail.
// Diagnostics are only emitted outside production.
const isDev = process.env.NODE_ENV !== "production";
function devLog(...args: unknown[]) {
  if (isDev) console.log(...args);
}
function devError(...args: unknown[]) {
  if (isDev) console.error(...args);
}

type SignupSource = "direct" | "social" | "onsite";
const TRIAL_LENGTH_MS = 3 * 24 * 60 * 60 * 1000;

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

async function insertAdminSignupNotification(input: {
  storeId: string;
  userEmail: string | null;
  userName: string;
  signupSource: SignupSource;
}) {
  const admin = getSupabaseAdmin();
  if (!admin) return;

  await admin.from("admin_notifications").insert({
    type: "signup_approval_request",
    store_id: input.storeId,
    user_email: input.userEmail,
    user_name: input.userName,
    metadata: { signup_source: input.signupSource },
  });
}

// OAuth code exchange + session-bearing redirects — never cache.
async function handleAuthCallback(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/templates";
  const signupSource = normalizeSignupSource(searchParams.get("source") ?? sourceFromNext(next, origin));

  const errorParam = searchParams.get("error");
  const errorDesc = searchParams.get("error_description");

  if (errorParam) {
    devError("[Auth Callback] OAuth error returned from provider:", errorParam);
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(errorDesc || errorParam)}`);
  }

  if (code) {
    const supabase = await getServerSupabase();
    if (supabase) {
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) {
        devError("[Auth Callback] Code exchange failed.");
        return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("Sign-in failed. Please try again.")}`);
      }

      const { data: userResult } = await supabase.auth.getUser();
      const user = userResult.user;
      if (user) {
        devLog("[Auth Callback] User authenticated.");
        // Check if a store exists for this user
        const { data: store, error: storeError } = await supabase
          .from("stores")
          .select("id")
          .eq("owner_id", user.id)
          .maybeSingle();

        if (storeError) {
          devError("[Auth Callback] Store query error.");
        }

        if (!store && !storeError) {
          devLog("[Auth Callback] No store found, creating default store for user.");
          const displayName = userDisplayName(user);
          const now = new Date();
          const accountStatus = signupSource === "onsite" ? "pending_approval" : "approved";
          const { data: createdStore, error: insertError } = await supabase.from("stores").insert({
            owner_id: user.id,
            name: `${displayName}'s Store`,
            currency: "INR",
            price_code: "MRP",
            default_paper_size: "A4",
            default_language: "en",
            brand_primary_color: "#ED1648",
            brand_accent_color: "#FFD700",
            signup_source: signupSource,
            account_status: accountStatus,
            trial_credits_total: 3,
            trial_credits_used: 0,
            trial_started_at: now.toISOString(),
            trial_expires_at: new Date(now.getTime() + TRIAL_LENGTH_MS).toISOString(),
            approved_at: accountStatus === "approved" ? now.toISOString() : null,
          }).select("id").single();

          if (insertError) {
            devError("[Auth Callback] Store creation error.");
          } else {
            devLog("[Auth Callback] Default store created successfully.");
            if (signupSource === "onsite" && createdStore?.id) {
              await insertAdminSignupNotification({
                storeId: String(createdStore.id),
                userEmail: user.email ?? null,
                userName: displayName,
                signupSource,
              });
            }
          }
        }
      } else {
        devError("[Auth Callback] No user object returned after session exchange.");
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  devError("[Auth Callback] No authorization code found in request.");
  // Fallback to login with a generic error message if something fails.
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("Sign-in failed. Please try again.")}`);
}

export const GET = withNoStore(handleAuthCallback);
