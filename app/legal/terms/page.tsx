import type { Metadata } from "next"
import Link from "next/link"

import { APP_BRAND } from "@/lib/brand"

export const metadata: Metadata = {
  title: `Terms & Conditions - ${APP_BRAND.name}`,
}

const sections = [
  {
    title: "1. Acceptance of Terms",
    body: [
      `By accessing, registering for, or using ${APP_BRAND.name} (the "Platform"), you acknowledge that you have read, understood, and agree to be bound by these Terms & Conditions, along with any policies referenced herein, including the Refund Policy and Privacy Policy.`,
      "If you do not agree, you must not use the Platform.",
    ],
  },
  {
    title: "2. Eligibility & Authority",
    body: [
      "You must be at least 18 years of age and legally capable of entering into a binding agreement.",
      "You confirm that you are authorized to act on behalf of the business, brand, or store you register on the Platform.",
      `${APP_BRAND.name} is intended strictly for lawful business promotion and commercial communication.`,
    ],
  },
  {
    title: "3. Account Registration & Free Usage Limits",
    body: [
      "Each user is responsible for maintaining the confidentiality of account credentials and for all activity under the account.",
      "A maximum of three free accounts are permitted per brand, store, business entity, phone number, email domain, device, or identifiable linkage.",
      "Creating additional free accounts to exploit free or watermarked downloads is misuse. We may detect, investigate, restrict, suspend, or permanently ban accounts involved in this abuse without prior notice.",
    ],
  },
  {
    title: "4. Permitted & Prohibited Use",
    body: [
      `You may use ${APP_BRAND.name} solely to create marketing creatives for your own business or store and to promote lawful products, offers, and services.`,
      "You must not share, resell, sublicense, scrape, reverse engineer, decompile, remove watermarks, bypass limits, automate access without written consent, or use the Platform for illegal, misleading, deceptive, or harmful promotions.",
    ],
  },
  {
    title: "5. Subscription, Payments & Access",
    body: [
      "All paid plans are prepaid unless explicitly stated otherwise. Access to paid features is granted only after successful payment confirmation.",
      "Pricing, plans, and features may change prospectively. Failed payment may result in downgrade, restriction, or suspension.",
    ],
  },
  {
    title: "6. Refund Policy",
    body: [
      "A 7-day refund window applies only to first-time subscriptions and is subject to fair usage.",
      "Refund eligibility requires fewer than 10 premium flyers downloaded and a request raised within 7 calendar days from purchase.",
      "Once the usage limit is exceeded or the refund window expires, the subscription becomes non-refundable. Abuse may result in restriction or termination.",
    ],
  },
  {
    title: "7. Intellectual Property Rights",
    body: [
      `All Platform software, infrastructure, templates, designs, layouts, and system-generated assets remain the exclusive property of ALPHENTA AI SOLUTIONS LLP.`,
      `You receive a limited, non-transferable, non-exclusive license to use generated flyers solely for your own business promotion. You may not claim ownership, resell, or redistribute ${APP_BRAND.name} templates or platform assets.`,
    ],
  },
  {
    title: "8. User Content & License",
    body: [
      "You retain ownership of content you upload, such as logos, text, and images.",
      "By uploading content, you grant us a royalty-free, worldwide license to use, store, process, and display it solely to operate the service, improve platform performance, provide support, troubleshoot, and perform quality assurance.",
      "You confirm that you have the rights to all content uploaded.",
    ],
  },
  {
    title: "9. Account Suspension & Termination",
    body: [
      "We may suspend or terminate any account, with or without notice, for violation of these Terms, abuse of free usage or refund policies, fraudulent behavior, deceptive behavior, or technical/security risks to the Platform.",
      "Termination does not entitle the user to any refund unless required by law.",
    ],
  },
  {
    title: "10. Service Availability & Modifications",
    body: [
      "The Platform is provided on an as-is and as-available basis. We do not guarantee uninterrupted or error-free service.",
      "Features, limits, or availability may be modified, upgraded, or discontinued at any time.",
    ],
  },
  {
    title: "11. Limitation of Liability",
    body: [
      "To the maximum extent permitted by law, we are not liable for indirect, incidental, special, or consequential damages.",
      "Total liability, if any, is limited to the amount paid by the user in the preceding billing cycle. We are not responsible for business losses, missed opportunities, or marketing outcomes.",
    ],
  },
  {
    title: "12. Indemnification",
    body: [
      "You agree to indemnify and hold harmless ALPHENTA AI SOLUTIONS LLP from claims, damages, or liabilities arising from your use of the Platform, content you upload, or violation of these Terms or applicable laws.",
    ],
  },
  {
    title: "13. Changes to Terms",
    body: [
      "We may update these Terms from time to time. Continued use of the Platform after changes constitutes acceptance of the updated Terms.",
    ],
  },
  {
    title: "14. Governing Law & Jurisdiction",
    body: [
      "These Terms are governed by the laws of India. Exclusive jurisdiction shall lie with courts in Maharashtra, India.",
    ],
  },
  {
    title: "15. Contact Information",
    body: [
      "Product support: hello@flyerstudiyo.com",
      "Company: ALPHENTA AI SOLUTIONS LLP, registered in Maharashtra, India. Company email: HELLO@ALPHETA.COM",
    ],
  },
]

export default function TermsPage() {
  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-8 text-slate-950">
      <article className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-10">
        <Link href="/onboarding" className="text-sm font-black text-primary underline-offset-4 hover:underline">
          Back to setup
        </Link>
        <header className="mt-6 border-b border-slate-200 pb-6">
          <h1 className="text-3xl font-black">Terms & Conditions</h1>
          <p className="mt-2 text-sm font-semibold text-slate-500">Effective Date: January 2026</p>
          <p className="mt-4 text-sm text-slate-600">
            Product: {APP_BRAND.name}. Company: ALPHENTA AI SOLUTIONS LLP.
          </p>
        </header>
        <div className="mt-8 space-y-7">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-lg font-black">{section.title}</h2>
              <div className="mt-3 space-y-3 text-sm leading-6 text-slate-600">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </article>
    </main>
  )
}
