import Link from "next/link";
import { AuthHeader } from "@/components/auth/AuthHeader";
import { SignupForm } from "@/components/auth/SignupForm";

export default function SignupPage() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <AuthHeader
        eyebrow="Get started in 60 seconds"
        title="Create your store"
        subtitle="No card needed. Make your first flyer today."
      />
      <SignupForm />
      <p className="text-center text-sm text-slate-600">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-primary hover:text-primary/80 hover:underline transition-colors">
          Sign in
        </Link>
      </p>
    </div>
  );
}
