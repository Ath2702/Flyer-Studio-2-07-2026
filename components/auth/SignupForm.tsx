"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLoadingOverlay } from "@/components/auth/AuthLoadingOverlay";
import { saveStoreProfile } from "@/lib/store-profile";
import { getBrowserSupabase } from "@/lib/supabase/client";

const schema = z.object({
  storeName: z.string().min(2, "At least 2 characters").max(80, "Keep it under 80 characters"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
});

type Values = z.infer<typeof schema>;

const PREFILL_STORAGE_KEY = "alphenta.prefillSampleProducts";
const TRIAL_LENGTH_MS = 3 * 24 * 60 * 60 * 1000;

function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  if (!password) return { score: 0, label: "", color: "" };
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  const levels = [
    { label: "Too short", color: "bg-destructive" },
    { label: "Weak", color: "bg-orange-500" },
    { label: "Fair", color: "bg-yellow-500" },
    { label: "Good", color: "bg-blue-500" },
    { label: "Strong", color: "bg-green-500" },
  ];
  return { score, ...levels[score] };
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

export function SignupForm() {
  const [hydrated, setHydrated] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingOverlay, setLoadingOverlay] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [prefillDemoProducts, setPrefillDemoProducts] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signedUp, setSignedUp] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { storeName: "", email: "", password: "" },
  });

  const passwordValue = useWatch({ control, name: "password" }) ?? "";
  const strength = getPasswordStrength(passwordValue);

  useEffect(() => {
    const stored = window.localStorage.getItem(PREFILL_STORAGE_KEY);
    if (stored !== null) setPrefillDemoProducts(stored === "true");
    setHydrated(true);

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const err = params.get("error");
      if (err) {
        setError(err);
      }
    }
  }, []);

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
          redirectTo: authCallbackUrl("/templates?welcome=1"),
        },
      });

      if (signInError) {
        console.error("[Auth] Google signup failed to start", signInError);
        setError(signInError.message);
        setSubmitting(false);
        setLoadingOverlay(false);
        return;
      }

      if (!data?.url) {
        console.error("[Auth] Google signup did not return a redirect URL.");
        setError("Google sign-up could not start. Check Supabase Google provider settings and try again.");
        setSubmitting(false);
        setLoadingOverlay(false);
      }
    } catch (oauthError) {
      console.error("[Auth] Google signup redirect failed", oauthError);
      setError("Google sign-up could not open. Please allow redirects/popups and try again.");
      setSubmitting(false);
      setLoadingOverlay(false);
    }
  }

  function updatePrefillDemoProducts(checked: boolean) {
    setPrefillDemoProducts(checked);
    window.localStorage.setItem(PREFILL_STORAGE_KEY, String(checked));
  }

  function suggestPassword() {
    const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$!";
    const pwd = Array.from({ length: 12 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    setValue("password", pwd, { shouldValidate: true });
    setShowPassword(true);
  }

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

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
    });

    if (signUpError) {
      setError(signUpError.message);
      setSubmitting(false);
      setLoadingOverlay(false);
      return;
    }

    if (data.user) {
      const signupSource = getSignupSource();
      const now = new Date();
      const accountStatus = signupSource === "onsite" ? "pending_approval" : "approved";
      await supabase.from("stores").insert({
        owner_id: data.user.id,
        name: values.storeName,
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
      });
    }

    saveStoreProfile({ name: values.storeName, email: values.email });
    setSubmittedEmail(values.email);
    setLoadingOverlay(false);

    if (data.session) {
      window.location.href = "/templates?welcome=1";
      return;
    }

    setSignedUp(true);
    setSubmitting(false);
  }

  if (signedUp) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-5 text-sm text-green-800 space-y-2">
        <p className="font-semibold text-base">Account created!</p>
        <p>
          Check <strong>{submittedEmail}</strong> for a confirmation link. After confirming, come back and{" "}
          <a href="/login" className="underline font-medium">sign in</a>.
        </p>
      </div>
    );
  }

  return (
    <form
      data-testid="signup-form"
      data-hydrated={hydrated ? "true" : "false"}
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-5"
    >
      <div className="space-y-2">
        <Label htmlFor="storeName" className="text-slate-700">Store Name</Label>
        <Controller
          name="storeName"
          control={control}
          render={({ field }) => {
            const { ref, ...inputProps } = field;
            void ref;
            return (
              <Input
                id="storeName"
                data-testid="signup-store-name"
                type="text"
                placeholder="GreenBasket Supermarket"
                autoComplete="organization"
                className="h-12 text-base md:text-base border-slate-300 bg-white text-slate-900 shadow-sm transition-all focus-visible:ring-primary focus-visible:border-primary"
                aria-invalid={Boolean(errors.storeName)}
                {...inputProps}
              />
            );
          }}
        />
        {errors.storeName && <p className="text-sm text-destructive">{errors.storeName.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="email" className="text-slate-700">Email</Label>
        <Controller
          name="email"
          control={control}
          render={({ field }) => {
            const { ref, ...inputProps } = field;
            void ref;
            return (
              <Input
                id="email"
                data-testid="signup-email"
                type="email"
                placeholder="you@yourstore.com"
                autoComplete="email"
                className="h-12 text-base md:text-base border-slate-300 bg-white text-slate-900 shadow-sm transition-all focus-visible:ring-primary focus-visible:border-primary"
                aria-invalid={Boolean(errors.email)}
                {...inputProps}
              />
            );
          }}
        />
        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password" className="text-slate-700">Password</Label>
          <button type="button" onClick={suggestPassword} className="text-xs text-primary hover:underline" tabIndex={-1}>
            Suggest password
          </button>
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
                  data-testid="signup-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  className="h-12 text-base pr-12 border-slate-300 bg-white text-slate-900 shadow-sm transition-all focus-visible:ring-primary focus-visible:border-primary"
                  aria-invalid={Boolean(errors.password)}
                  {...inputProps}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            );
          }}
        />

        {passwordValue && (
          <div className="space-y-1">
            <div className="flex gap-1">
              {[1, 2, 3, 4].map((index) => (
                <div
                  key={index}
                  className={`h-1 flex-1 rounded-full transition-colors ${
                    strength.score >= index ? strength.color : "bg-muted"
                  }`}
                />
              ))}
            </div>
            <p
              className={`text-xs ${
                strength.score <= 1
                  ? "text-destructive"
                  : strength.score <= 2
                    ? "text-orange-500"
                    : "text-muted-foreground"
              }`}
            >
              {strength.label}
            </p>
          </div>
        )}

        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 shadow-sm transition-colors hover:border-primary/30 hover:bg-slate-100/50">
        <Checkbox
          id="prefillDemoProducts"
          checked={prefillDemoProducts}
          onCheckedChange={updatePrefillDemoProducts}
          className="mt-0.5"
        />
        <Label htmlFor="prefillDemoProducts" className="leading-5">
          Pre-fill 12 sample products so I can explore
        </Label>
      </div>

      <button
        type="button"
        data-testid="signup-submit"
        onClick={() => void handleSubmit(onSubmit)()}
        className={buttonVariants({ className: "h-12 w-full text-base font-semibold shadow-md transition-all hover:scale-[1.02]" })}
        disabled={submitting}
      >
        {submitting && !loadingOverlay && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Create my store
      </button>

      <div className="relative flex py-2 items-center">
        <div className="flex-grow border-t border-border"></div>
        <span className="flex-shrink mx-4 text-xs text-muted-foreground uppercase">Or continue with</span>
        <div className="flex-grow border-t border-border"></div>
      </div>

      <button
        type="button"
        onClick={handleGoogleSignIn}
        className={buttonVariants({ variant: "outline", className: "h-12 w-full text-base font-semibold gap-2" })}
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
        Sign up with Google
      </button>

      {error && <p className="text-sm text-destructive text-center">{error}</p>}

      <AuthLoadingOverlay visible={loadingOverlay} message="Creating your store, just a moment…" />
    </form>
  );
}
