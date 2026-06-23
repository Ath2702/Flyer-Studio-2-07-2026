import Link from "next/link"
import { FlaskConical } from "lucide-react"

// Shown in place of the AI Lab page while the feature is hidden from the public.
export function AILabComingSoon() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center text-center" data-testid="ai-lab-coming-soon">
      <div className="mb-5 flex size-16 items-center justify-center rounded-2xl bg-[#FFF1F3] text-[#ED1648] shadow-sm dark:bg-[#ED1648]/10 dark:text-rose-500">
        <FlaskConical className="size-8" aria-hidden />
      </div>
      <h1 className="text-3xl font-black text-foreground">AI Lab is coming soon</h1>
      <p className="mt-3 text-base text-muted-foreground">
        We&apos;re putting the finishing touches on AI-generated flyer backgrounds. It&apos;ll be ready shortly -
        in the meantime you can build great flyers from our templates.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/templates"
          className="rounded-[8px] bg-[#ED1648] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#C8103A]"
        >
          Browse Templates
        </Link>
        <Link
          href="/baskets"
          className="rounded-[8px] border border-border bg-card px-5 py-2.5 text-sm font-bold text-foreground transition hover:border-[#ED1648]/50 hover:bg-accent/50"
        >
          Go to Baskets
        </Link>
      </div>
    </div>
  )
}
