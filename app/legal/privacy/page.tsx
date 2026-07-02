import type { Metadata } from "next"
import Link from "next/link"

import { APP_BRAND } from "@/lib/brand"

export const metadata: Metadata = {
  title: `Privacy Policy - ${APP_BRAND.name}`,
}

const sections = [
  {
    title: "1. Information We Collect",
    body: [
      "Personal data: name, phone number, email, store/business name, and billing information during signup and subscription.",
      "Usage data: flyer creation activity, templates used, product selections, and time spent within the app.",
      "Analytics data: aggregated behavior data such as page views, actions, and session frequency.",
      "Device and technical data: IP address, browser details, device identifiers, and approximate location.",
      "User-generated content: flyers created, product details added, and photos uploaded by the user.",
      "Customer support, marketing preference, marketing pixel, payment, and WhatsApp communication metadata where applicable.",
    ],
  },
  {
    title: "2. How We Use Your Data",
    body: [
      `We use your data to deliver and improve ${APP_BRAND.name}, assist with onboarding, training, and customer support, analyze usage patterns, prevent fraud, ensure platform security, comply with legal requirements, and send important account communications.`,
      "We may also use aggregate or anonymized data to improve templates, develop future products, and run permitted remarketing through platforms such as Facebook/Instagram.",
    ],
  },
  {
    title: "3. Legal Basis for Processing",
    body: [
      "We process data based on consent, contractual necessity, and legitimate interests such as fraud prevention, analytics, service improvement, and support.",
    ],
  },
  {
    title: "4. Data Sharing & Disclosure",
    body: [
      "Data may be shared with authorized service providers such as cloud infrastructure, analytics, and payment gateways under confidentiality obligations.",
      "We may disclose data to legal or regulatory authorities when required by law. We do not sell or rent your personal data.",
    ],
  },
  {
    title: "5. Data Retention",
    body: [
      "Data is retained only as long as necessary for service delivery, legal compliance, or legitimate business interests.",
      "You may request deletion, correction, or export of your personal data by emailing hello@flyerstudiyo.com. If you withdraw consent, some features or access may be restricted.",
    ],
  },
  {
    title: "6. Data Security",
    body: [
      "We follow industry-standard security practices including encrypted storage, secure hosting, access controls, and audits.",
      "No system is completely immune to breaches. Use of the service is at your own risk.",
    ],
  },
  {
    title: "7. User Rights",
    body: [
      "You have the right to access your data, request correction or deletion, restrict or object to processing, withdraw consent, and request data portability where applicable.",
    ],
  },
  {
    title: "8. International Data Transfers",
    body: [
      "Some data may be processed outside India by service providers. We use appropriate safeguards as required by applicable law.",
    ],
  },
  {
    title: "9. Cookies & Tracking",
    body: [
      "We may use first-party cookies, analytics tools, and marketing pixels where permitted to understand usage and improve the product.",
      "You can manage cookies via browser settings, but some features may be limited.",
    ],
  },
  {
    title: "10. Changes to This Privacy Policy",
    body: [
      "We may update this policy periodically. Material changes will be communicated via email or in-app notice. Continued use of the Platform constitutes acceptance.",
    ],
  },
  {
    title: "11. Contact",
    body: [
      "For privacy-related queries: hello@flyerstudiyo.com",
      "Company: ALPHENTA AI SOLUTIONS LLP, registered in Maharashtra, India. Company email: HELLO@ALPHETA.COM",
    ],
  },
]

export default function PrivacyPage() {
  return (
    <main className="min-h-dvh bg-slate-50 px-4 py-8 text-slate-950">
      <article className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-10">
        <Link href="/onboarding" className="text-sm font-black text-primary underline-offset-4 hover:underline">
          Back to setup
        </Link>
        <header className="mt-6 border-b border-slate-200 pb-6">
          <h1 className="text-3xl font-black">Privacy Policy</h1>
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
