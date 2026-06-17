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

  return (
    <form
      data-testid="login-form"
      data-hydrated={hydrated ? "true" : "false"}
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5"
    >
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
        className={buttonVariants({ className: "h-12 w-full text-base font-semibold" })}
        disabled={submitting}
      >
        {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Sign in
      </button>

      {/* Error */}
      {error && (
        <p className="text-sm text-destructive text-center">{error}</p>
      )}

      <AuthLoadingOverlay visible={loadingOverlay} message="Hold on, opening your store…" />
    </form>
  );
}
