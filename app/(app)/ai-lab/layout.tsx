import { AILabComingSoon } from "@/components/ai-lab/AILabComingSoon"
import { isAILabEnabled } from "@/lib/feature-flags"

// Gates the whole /ai-lab route. While AI Lab is hidden from the public, anyone
// visiting sees a "Coming soon" page instead of the (not-yet-ready) feature.
// Flip the flag (see lib/feature-flags.ts) to restore the real page.
export default function AILabLayout({ children }: { children: React.ReactNode }) {
  if (!isAILabEnabled()) {
    return <AILabComingSoon />
  }
  return <>{children}</>
}
