"use client"

import { Check, ChevronRight, Loader2, MapPin, Phone, Search, ShieldCheck, Store, Tag } from "lucide-react"
import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { APP_BRAND } from "@/lib/brand"
import { INDIA_STATES, STORE_CATEGORIES, sanitizeIndianMobileInput, validateStoreOnboardingInput } from "@/lib/onboarding"
import { saveStoreProfile } from "@/lib/store-profile"
import { cn } from "@/lib/utils"

type InitialStore = {
  name?: string | null
  whatsapp_number?: string | null
  country_code?: string | null
  state?: string | null
  store_category?: string | null
}

type FieldErrors = Partial<Record<"storeName" | "mobile" | "state" | "acceptedTerms" | "acceptedPrivacy" | "general", string>>

function StepRail({ step }: { step: number }) {
  const steps = ["Store Info", "Location", "Finalize"]

  return (
    <div className="grid grid-cols-[1fr_1fr_1fr] items-start gap-2">
      {steps.map((label, index) => {
        const current = index + 1
        const done = current < step
        const active = current === step

        return (
          <div key={label} className="relative flex flex-col items-center gap-2 text-center">
            {index > 0 ? (
              <div className={cn("absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2", current <= step ? "bg-primary" : "bg-slate-200")} />
            ) : null}
            <div
              className={cn(
                "relative z-10 grid size-10 place-items-center rounded-full border-2 bg-white text-sm font-black shadow-sm",
                done || active ? "border-primary text-primary" : "border-slate-200 text-slate-300",
                done ? "bg-primary text-white" : ""
              )}
            >
              {done ? <Check className="size-5" /> : active ? <span className="size-3 rounded-full bg-current" /> : current}
            </div>
            <span className={cn("text-xs font-black", done || active ? "text-primary" : "text-slate-400")}>{label}</span>
          </div>
        )
      })}
    </div>
  )
}

export function StoreOnboardingWizard({ initialStore }: { initialStore: InitialStore | null }) {
  const [step, setStep] = useState(1)
  const [storeName, setStoreName] = useState(initialStore?.name && initialStore.name !== "My Store" ? initialStore.name : "")
  const [mobile, setMobile] = useState(sanitizeIndianMobileInput(initialStore?.whatsapp_number ?? ""))
  const [state, setState] = useState(initialStore?.state ?? "")
  const [stateSearch, setStateSearch] = useState(initialStore?.state ?? "")
  const [storeCategory, setStoreCategory] = useState(initialStore?.store_category ?? "")
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [acceptedLegal, setAcceptedLegal] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)

  const filteredStates = useMemo(() => {
    const query = stateSearch.trim().toLowerCase()
    if (!query) return INDIA_STATES
    return INDIA_STATES.filter((item) => item.toLowerCase().includes(query))
  }, [stateSearch])

  function validateCurrent(nextStep: number) {
    const result = validateStoreOnboardingInput({
      storeName,
      mobile,
      countryCode: "IN",
      state,
      storeCategory,
      acceptedTerms: acceptedLegal,
      acceptedPrivacy: acceptedLegal,
    })

    if (!result.ok) {
      const nextErrors = result.errors
      if (nextStep === 2) {
        setErrors({
          storeName: nextErrors.storeName,
        })
        return !nextErrors.storeName
      }
      setErrors(nextErrors)
      return false
    }

    setErrors({})
    return true
  }

  function goLocationStep() {
    if (!validateCurrent(2)) return
    setStep(2)
  }

  async function submit() {
    if (!validateCurrent(3)) return
    setSaving(true)
    setErrors({})

    const response = await fetch("/api/onboarding/complete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        storeName,
        mobile,
        countryCode: "IN",
        state,
        storeCategory,
        acceptedTerms: acceptedLegal,
        acceptedPrivacy: acceptedLegal,
      }),
    })

    const payload = await response.json().catch(() => ({}))

    if (!response.ok) {
      setErrors({
        ...(payload.fields ?? {}),
        general: payload.error ?? "Could not complete setup. Please try again.",
      })
      setSaving(false)
      return
    }

    saveStoreProfile({
      name: storeName,
      whatsapp_number: mobile,
      address: state,
      country_code: "IN",
      state,
      store_category: storeCategory || undefined,
    })
    setSaving(false)
    setStep(3)
  }

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-slate-950 px-4 py-8 text-slate-950">
      <div className="absolute inset-0 bg-[url('/templates/hero/weekend-big-deals.png')] bg-cover bg-center opacity-45 blur-sm scale-105" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,#ED1648_0,transparent_34%),linear-gradient(135deg,rgba(0,0,0,.72),rgba(15,23,42,.52))]" />

      <section className="relative w-full max-w-[430px] rounded-[18px] border border-white/35 bg-white p-7 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={APP_BRAND.logoMarkSrc} alt="" className="size-9" />
            <div>
              <p className="text-sm font-black text-slate-950">{APP_BRAND.name}</p>
              <p className="text-xs font-semibold text-slate-500">Profile setup</p>
            </div>
          </div>
          <div className="rounded-full bg-primary/10 px-3 py-1 text-xs font-black text-primary">India</div>
        </div>

        <div className="space-y-6">
          <div className="text-center">
            <h1 className="text-2xl font-black text-primary">
              {step === 1 ? "Store Details" : step === 2 ? "Location & Contact" : "Welcome Aboard!"}
            </h1>
          </div>

          <StepRail step={step} />

          {step === 1 ? (
            <div className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="storeName" className="font-black text-slate-700">Store Name</Label>
                <div className="relative">
                  <Store className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="storeName"
                    value={storeName}
                    onChange={(event) => setStoreName(event.target.value)}
                    placeholder="e.g. Acme Supermarket"
                    className="h-12 rounded-xl border-slate-200 bg-slate-50 pl-12 text-base font-semibold text-slate-900 focus-visible:border-primary focus-visible:ring-primary/30"
                  />
                </div>
                {errors.storeName ? <p className="text-xs font-semibold text-destructive">{errors.storeName}</p> : null}
              </div>

              <div className="space-y-2">
                <Label className="font-black text-slate-700">Store Category</Label>
                <button
                  type="button"
                  onClick={() => setCategoryOpen((open) => !open)}
                  className="flex h-12 w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 text-left text-sm font-bold text-slate-600 transition hover:border-primary/50"
                >
                  <span className="flex items-center gap-3">
                    <Tag className="size-5 text-slate-400" />
                    {storeCategory || "Select Category"}
                  </span>
                  <ChevronRight className={cn("size-4 transition", categoryOpen ? "rotate-90 text-primary" : "text-slate-400")} />
                </button>
                {categoryOpen ? (
                  <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-slate-100 bg-white p-2 shadow-inner">
                    {STORE_CATEGORIES.map((category) => (
                      <button
                        key={category}
                        type="button"
                        onClick={() => {
                          setStoreCategory(category)
                          setCategoryOpen(false)
                        }}
                        className={cn(
                          "min-h-10 rounded-lg border px-2 text-sm font-bold transition",
                          storeCategory === category
                            ? "border-primary bg-primary text-white"
                            : "border-slate-100 bg-slate-50 text-slate-600 hover:border-primary/40 hover:bg-primary/5"
                        )}
                      >
                        {category}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <Button type="button" onClick={goLocationStep} className="h-12 w-full rounded-xl bg-primary text-base font-black shadow-lg shadow-primary/25 hover:bg-primary/90">
                Next
              </Button>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="font-black text-slate-700">Country</Label>
                  <div className="flex h-12 items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-black text-primary">
                    <MapPin className="size-4 text-slate-400" />
                    India
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="stateSearch" className="font-black text-slate-700">State</Label>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <Input
                      id="stateSearch"
                      value={stateSearch}
                      onChange={(event) => {
                        setStateSearch(event.target.value)
                        setState("")
                      }}
                      placeholder="Search"
                      className="h-12 rounded-xl border-slate-200 bg-slate-50 pl-9 font-semibold focus-visible:border-primary focus-visible:ring-primary/30"
                    />
                  </div>
                </div>
              </div>

              <div className="grid max-h-40 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-2">
                {filteredStates.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      setState(item)
                      setStateSearch(item)
                    }}
                    className={cn(
                      "min-h-9 rounded-lg border px-2 text-sm font-bold transition",
                      state === item
                        ? "border-primary bg-primary text-white"
                        : "border-white bg-white text-slate-600 hover:border-primary/40"
                    )}
                  >
                    {item}
                  </button>
                ))}
              </div>
              {errors.state ? <p className="text-xs font-semibold text-destructive">{errors.state}</p> : null}

              <div className="space-y-2">
                <Label htmlFor="mobile" className="font-black text-slate-700">Mobile Number</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate-400" />
                  <Input
                    id="mobile"
                    value={mobile}
                    onChange={(event) => setMobile(sanitizeIndianMobileInput(event.target.value))}
                    placeholder="+91 9876543210"
                    inputMode="tel"
                    maxLength={10}
                    className="h-12 rounded-xl border-slate-200 bg-slate-50 pl-12 text-base font-semibold text-slate-900 focus-visible:border-primary focus-visible:ring-primary/30"
                  />
                </div>
                {errors.mobile ? <p className="text-xs font-semibold text-destructive">{errors.mobile}</p> : null}
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-semibold text-slate-600">
                <Checkbox
                  checked={acceptedLegal}
                  onCheckedChange={(checked) => setAcceptedLegal(checked === true)}
                  className="mt-0.5"
                />
                <span>
                  I accept the{" "}
                  <a href="/legal/terms" target="_blank" rel="noreferrer" className="font-black text-primary underline-offset-4 hover:underline">
                    Terms & Conditions
                  </a>{" "}
                  and{" "}
                  <a href="/legal/privacy" target="_blank" rel="noreferrer" className="font-black text-primary underline-offset-4 hover:underline">
                    Privacy Policy
                  </a>
                  .
                </span>
              </label>
              {errors.acceptedTerms || errors.acceptedPrivacy ? (
                <p className="text-xs font-semibold text-destructive">{errors.acceptedTerms ?? errors.acceptedPrivacy}</p>
              ) : null}
              {errors.general ? <p className="text-sm font-semibold text-destructive">{errors.general}</p> : null}

              <div className="grid grid-cols-[auto_1fr] gap-3">
                <Button type="button" variant="outline" onClick={() => setStep(1)} className="h-12 rounded-xl px-5 font-black">
                  Back
                </Button>
                <Button type="button" onClick={submit} disabled={saving} className="h-12 rounded-xl bg-primary text-base font-black shadow-lg shadow-primary/25 hover:bg-primary/90">
                  {saving ? <Loader2 className="animate-spin" /> : null}
                  Continue
                </Button>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-7 py-6 text-center">
              <div className="mx-auto grid size-16 place-items-center rounded-[18px] bg-primary text-white shadow-xl shadow-primary/25">
                <ShieldCheck className="size-9" />
              </div>
              <div>
                <h2 className="text-2xl font-black text-slate-950">Setup Completed!</h2>
                <p className="mt-2 text-sm font-semibold leading-6 text-slate-500">
                  Your store profile is ready. You can now select a template and start creating flyers.
                </p>
              </div>
              <Button type="button" onClick={() => { window.location.href = "/templates" }} className="h-12 w-full rounded-xl bg-green-600 text-base font-black shadow-lg shadow-green-600/25 hover:bg-green-700">
                Let&apos;s Start
              </Button>
            </div>
          ) : null}
        </div>
      </section>
    </main>
  )
}
