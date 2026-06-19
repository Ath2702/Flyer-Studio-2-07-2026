import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/templates";

  const errorParam = searchParams.get("error");
  const errorDesc = searchParams.get("error_description");

  if (errorParam) {
    console.error("[Auth Callback] OAuth Error returned from Supabase:", errorParam, errorDesc);
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(errorDesc || errorParam)}`);
  }

  if (code) {
    const supabase = getServerSupabase();
    if (supabase) {
      console.log("[Auth Callback] Exchanging code for session...");
      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeError) {
        console.error("[Auth Callback] Code exchange error:", exchangeError);
        return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(exchangeError.message)}`);
      }

      const { data: userResult } = await supabase.auth.getUser();
      const user = userResult.user;
      if (user) {
        console.log("[Auth Callback] User authenticated:", user.email);
        // Check if a store exists for this user
        const { data: store, error: storeError } = await supabase
          .from("stores")
          .select("id")
          .eq("owner_id", user.id)
          .maybeSingle();

        if (storeError) {
          console.error("[Auth Callback] Store query error:", storeError);
        }

        if (!store && !storeError) {
          console.log("[Auth Callback] No store found, creating default store for user...");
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
            console.error("[Auth Callback] Store creation error:", insertError);
          } else {
            console.log("[Auth Callback] Default store created successfully.");
          }
        }
      } else {
        console.error("[Auth Callback] No user object returned after session exchange.");
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  console.error("[Auth Callback] No authorization code found in request.");
  // Fallback to login with error message if something fails
  return NextResponse.redirect(`${origin}/login?error=Google authentication failed. No auth code found.`);
}
