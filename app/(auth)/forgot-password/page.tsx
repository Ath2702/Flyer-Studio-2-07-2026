"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
});

type Values = z.infer<typeof schema>;

export default function ForgotPasswordPage() {
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
    },
  });

  async function onSubmit() {
    setSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setSubmitting(false);
    setSent(true);
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <AuthHeader
        eyebrow="Password help"
        title="Reset your password"
        subtitle="Enter your email and we will send reset instructions."
      />

      {sent ? (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-500">
          <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800 shadow-sm">
            If an account exists for that email, we&apos;ve sent a reset link.
          </p>
          <Link href="/login" className={buttonVariants({ className: "h-12 w-full text-base font-semibold shadow-md transition-transform hover:scale-[1.02]" })}>
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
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
            {errors.email && <p className="text-sm text-destructive font-medium">{errors.email.message}</p>}
          </div>

          <Button type="submit" className="h-12 w-full text-base font-semibold shadow-md transition-all hover:scale-[1.02]" disabled={submitting}>
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send reset link
          </Button>
        </form>
      )}

      <p className="text-center text-sm text-slate-600">
        Remembered your password?{" "}
        <Link href="/login" className="font-semibold text-primary hover:text-primary/80 hover:underline transition-colors">
          Sign in
        </Link>
      </p>
    </div>
  );
}
