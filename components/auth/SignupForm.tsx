"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveStoreProfile } from "@/lib/store-profile";

const schema = z.object({
  storeName: z.string().min(2, "At least 2 characters").max(80, "Keep it under 80 characters"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "At least 8 characters"),
});

type Values = z.infer<typeof schema>;

const PREFILL_STORAGE_KEY = "alphenta.prefillSampleProducts";

export function SignupForm() {
  const [hydrated, setHydrated] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [prefillDemoProducts, setPrefillDemoProducts] = useState(true);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      storeName: "",
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    const stored = window.localStorage.getItem(PREFILL_STORAGE_KEY);
    if (stored !== null) {
      setPrefillDemoProducts(stored === "true");
    }
    setHydrated(true);
  }, []);

  function updatePrefillDemoProducts(checked: boolean) {
    setPrefillDemoProducts(checked);
    window.localStorage.setItem(PREFILL_STORAGE_KEY, String(checked));
  }

  async function onSubmit(values: Values) {
    setSubmitting(true);
    saveStoreProfile({
      name: values.storeName,
      email: values.email,
    });
    await new Promise((resolve) => setTimeout(resolve, 600));
    window.location.href = "/templates?welcome=1";
  }

  return (
    <form data-testid="signup-form" data-hydrated={hydrated ? "true" : "false"} onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="storeName">Store Name</Label>
        <Controller
          name="storeName"
          control={control}
          render={({ field }) => {
            const { ref, ...inputProps } = field;
            void ref;
            return (
              <Input
                id="storeName"
                type="text"
                placeholder="GreenBasket Supermarket"
                autoComplete="organization"
                className="h-12 text-base md:text-base"
                aria-invalid={Boolean(errors.storeName)}
                {...inputProps}
              />
            );
          }}
        />
        {errors.storeName && <p className="text-sm text-destructive">{errors.storeName.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Controller
          name="email"
          control={control}
          render={({ field }) => {
            const { ref, ...inputProps } = field;
            void ref;
            return (
              <Input
                id="email"
                type="email"
                placeholder="you@yourstore.com"
                autoComplete="email"
                className="h-12 text-base md:text-base"
                aria-invalid={Boolean(errors.email)}
                {...inputProps}
              />
            );
          }}
        />
        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <Controller
          name="password"
          control={control}
          render={({ field }) => {
            const { ref, ...inputProps } = field;
            void ref;
            return (
              <Input
                id="password"
                type="password"
                placeholder="At least 8 characters"
                autoComplete="new-password"
                className="h-12 text-base md:text-base"
                aria-invalid={Boolean(errors.password)}
                {...inputProps}
              />
            );
          }}
        />
        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-border bg-muted/35 p-3">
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
        onClick={() => void handleSubmit(onSubmit)()}
        className={buttonVariants({ className: "h-12 w-full text-base font-semibold" })}
        disabled={submitting}
      >
        {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Create my store
      </button>
    </form>
  );
}
