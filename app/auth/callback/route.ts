import { NextResponse } from "next/server";
import { withNoStore } from "@/lib/server/cache-control";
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

// OAuth code exchange + session-bearing redirects — never cache.
async function handleAuthCallback(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/templates";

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
          const displayName = user.user_metadata?.full_name || user.email?.split("@")[0] || "My Store";
          const { error: insertError } = await supabase.from("stores").insert({
            owner_id: user.id,
            name: `${displayName}'s Store`,
            currency: "INR",
            price_code: "MRP",
            default_paper_size: "A4",
            default_language: "en",
            brand_primary_color: "#ED1648",
            brand_accent_color: "#FFD700",
          });

          if (insertError) {
            devError("[Auth Callback] Store creation error.");
          } else {
            devLog("[Auth Callback] Default store created successfully.");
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
