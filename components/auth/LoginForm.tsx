"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLoadingOverlay } from "@/components/auth/AuthLoadingOverlay";
import { getBrowserSupabase } from "@/lib/supabase/client";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "At least 6 characters"),
});

type Values = z.infer<typeof schema>;

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

async function waitForSupabaseAuthCookie() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) return;

  let projectRef: string | null = null;
  try {
    projectRef = new URL(url).hostname.split(".")[0] ?? null;
  } catch {
    return;
  }

  if (!projectRef) return;

  const cookieName = `sb-${projectRef}-auth-token=`;
  const deadline = Date.now() + 2_000;
  while (Date.now() < deadline) {
    if (document.cookie.split("; ").some((cookie) => cookie.startsWith(cookieName))) {
      return;
    }
    await sleep(50);
  }
}

function getSignupSource() {
  if (typeof window === "undefined") return "direct";
  const source = new URLSearchParams(window.location.search).get("source");
  return source === "social" || source === "onsite" ? source : "direct";
}

function authCallbackUrl(next = "/templates") {
  const params = new URLSearchParams({ next, source: getSignupSource() });
  return `${window.location.origin}/auth/callback?${params.toString()}`;
}

export function LoginForm() {
  const [hydrated, setHydrated] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingOverlay, setLoadingOverlay] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    setHydrated(true);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const err = params.get("error");
      if (err) {
        setError(err);
      }
    }
  }, []);

  async function onSubmit(values: Values) {
    setSubmitting(true);
    setLoadingOverlay(true);
    setError(null);

    const supabase = getBrowserSupabase();

    if (!supabase) {
      setError("Connection error. Please refresh and try again.");
      setSubmitting(false);
      setLoadingOverlay(false);
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (signInError) {
      setError(signInError.message);
      setSubmitting(false);
      setLoadingOverlay(false);
      return;
    }

    await waitForSupabaseAuthCookie();
    window.location.href = "/templates";
  }

  async function handleGoogleSignIn() {
    setSubmitting(true);
    setLoadingOverlay(true);
    setError(null);

    const supabase = getBrowserSupabase();
    if (!supabase) {
      setError("Connection error. Please refresh and try again.");
      setSubmitting(false);
      setLoadingOverlay(false);
      return;
    }

    try {
      const { data, error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: authCallbackUrl(),
        },
      });

      if (signInError) {
        console.error("[Auth] Google sign-in failed to start", signInError);
        setError(signInError.message);
        setSubmitting(false);
        setLoadingOverlay(false);
        return;
      }

      if (!data?.url) {
        console.error("[Auth] Google sign-in did not return a redirect URL.");
        setError("Google sign-in could not start. Check Supabase Google provider settings and try again.");
        setSubmitting(false);
        setLoadingOverlay(false);
      }
    } catch (oauthError) {
      console.error("[Auth] Google sign-in redirect failed", oauthError);
      setError("Google sign-in could not open. Please allow redirects/popups and try again.");
      setSubmitting(false);
      setLoadingOverlay(false);
    }
  }

  return (
    <form
      data-testid="login-form"
      data-hydrated={hydrated ? "true" : "false"}
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5"
    >
      {/* Google sign-in — primary action for kirana store owners with Gmail accounts */}
      <button
        type="button"
        onClick={handleGoogleSignIn}
        className={buttonVariants({ className: "h-12 w-full text-base font-semibold gap-2 bg-red-600 hover:bg-red-700 text-white shadow-md hover:shadow-lg transition-all" })}
        disabled={submitting}
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24">
          <path
            fill="currentColor"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="currentColor"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="currentColor"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="currentColor"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        Continue with Google
      </button>

      <div className="relative flex py-2 items-center">
        <div className="flex-grow border-t border-slate-200"></div>
        <span className="flex-shrink mx-4 text-xs text-slate-500 uppercase tracking-wider">or sign in with email</span>
        <div className="flex-grow border-t border-slate-200"></div>
      </div>

      {/* Email */}
      <div className="space-y-2">
        <Label htmlFor="email" className="text-slate-900 font-semibold">Email</Label>
        <Controller
          name="email"
          control={control}
          render={({ field }) => {
            const { ref, ...inputProps } = field;
            void ref;
            return (
              <Input
                id="email"
                data-testid="login-email"
                type="email"
                placeholder="you@yourstore.com"
                autoComplete="email"
                className="h-12 text-base md:text-base bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-primary shadow-sm"
                aria-invalid={Boolean(errors.email)}
                {...inputProps}
              />
            );
          }}
        />
        {errors.email && (
          <p className="text-sm text-destructive">{errors.email.message}</p>
        )}
      </div>

      {/* Password */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password" className="text-slate-900 font-semibold">Password</Label>
          <Link
            href="/forgot-password"
            className="text-xs text-muted-foreground hover:text-primary"
          >
            Forgot password?
          </Link>
        </div>
        <Controller
          name="password"
          control={control}
          render={({ field }) => {
            const { ref, ...inputProps } = field;
            void ref;
            return (
              <div className="relative">
                <Input
                  id="password"
                  data-testid="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="h-12 text-base pr-12 bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus-visible:ring-primary shadow-sm"
                  aria-invalid={Boolean(errors.password)}
                  {...inputProps}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>
            );
          }}
        />
        {errors.password && (
          <p className="text-sm text-destructive">{errors.password.message}</p>
        )}
      </div>

      <button
        type="button"
        data-testid="login-submit"
        onClick={() => void handleSubmit(onSubmit)()}
        className={buttonVariants({ variant: "outline", className: "h-12 w-full text-base font-semibold border-slate-300 hover:bg-slate-50" })}
        disabled={submitting}
      >
        {submitting && !loadingOverlay && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Sign in with email
      </button>

      {/* Error */}
      {error && (
        <p className="text-sm text-destructive text-center">{error}</p>
      )}

      <AuthLoadingOverlay visible={loadingOverlay} message="Hold on, opening your store…" />
    </form>
  );
}
