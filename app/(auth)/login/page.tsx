import Link from "next/link";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { LoginForm } from "@/components/auth/LoginForm";
import { APP_BRAND } from "@/lib/brand";

export default function LoginPage() {
  return (
    <div className="space-y-8">
      <AuthHeader
        eyebrow="Welcome back"
        title="Sign in to your store"
        subtitle="Pick up where you left off."
      />
      <LoginForm />
      <p className="text-center text-sm text-slate-600">
        New to {APP_BRAND.name}?{" "}
        <Link href="/signup" className="font-semibold text-primary hover:text-primary/80 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
