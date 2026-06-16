"use client"

import { ChangeEvent, FormEvent, useEffect, useState } from "react"
import { AlertCircle, ImageUp, RotateCcw, Save } from "lucide-react"
import { toast } from "sonner"
import { motion } from "motion/react"

import { LogoBadge } from "@/components/editor/canvas/LogoBadge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { APP_BRAND } from "@/lib/brand"
import { fileToOptimizedDataUrl } from "@/lib/image-storage"
import { getMissingStoreProfileFields } from "@/lib/is-store-profile-complete"
import {
  DEFAULT_PROFILE,
  getStoreProfile,
  loadStoreProfileFromSupabase,
  saveStoreProfile,
  type StoreCurrency,
  type StoreProfile,
} from "@/lib/store-profile"

const currencies: StoreCurrency[] = ["INR", "USD", "AED", "GBP"]
const paperSizes: StoreProfile["default_paper_size"][] = ["A5", "A4", "A3"]
const languages: StoreProfile["default_language"][] = ["en", "mr"]

function fieldValue(value: string | undefined) {
  return value ?? ""
}

export default function StorePage() {
  const [profile, setProfile] = useState<StoreProfile>(DEFAULT_PROFILE)
  const [profileLoaded, setProfileLoaded] = useState(false)
  const missingFields = getMissingStoreProfileFields(profile)
  const profileComplete = missingFields.length === 0

  useEffect(() => {
    setProfile(getStoreProfile())
    setProfileLoaded(true)
    void loadStoreProfileFromSupabase().then((remote) => {
      if (!remote) return
      const merged = saveStoreProfile(remote)
      setProfile(merged)
    })
  }, [])

  function update<K extends keyof StoreProfile>(key: K, value: StoreProfile[K]) {
    setProfile((current) => ({ ...current, [key]: value }))
  }

  async function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const imageUrl = await fileToOptimizedDataUrl(file, { maxDimension: 512, quality: 0.86 })
      update("logo_url", imageUrl)
    } catch {
      toast.error("Could not read logo image")
    }
  }

  function resetColors() {
    setProfile((current) => ({
      ...current,
      primary_color: DEFAULT_PROFILE.primary_color,
      accent_color: DEFAULT_PROFILE.accent_color,
    }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const saved = saveStoreProfile(profile)
    setProfile(saved)
    if (profileComplete) {
      toast.success("Store profile saved")
    } else {
      toast.error(`Store profile saved. Add ${missingFields.map((field) => field.label.toLowerCase()).join(", ")} before using live flyers.`)
    }
  }

  return (
    <motion.form 
      onSubmit={handleSubmit} 
      className="mx-auto flex max-w-5xl flex-col gap-5"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, staggerChildren: 0.1 }}
    >
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-black tracking-tight text-foreground">Store Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">Your profile auto-fills flyer headers, footers, colors, and defaults.</p>
      </div>

      {profileLoaded && !profileComplete ? (
        <Alert data-testid="store-setup-warning" className="border-yellow-200 bg-yellow-50 text-yellow-950 animate-in fade-in slide-in-from-top-2 duration-300">
          <AlertCircle aria-hidden className="size-4" />
          <AlertTitle>Set up store before live flyers</AlertTitle>
          <AlertDescription className="text-yellow-900">
            Missing: {missingFields.map((field) => field.label).join(", ")}. These details keep exported flyers from showing placeholders.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 md:grid-cols-3">
        <div className="flex flex-col gap-6 md:col-span-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1, duration: 0.5 }}
          >
            <Card className="overflow-hidden transition-all duration-300 hover:shadow-lg border-border/50 bg-card/40 backdrop-blur-md">
              <CardHeader className="bg-muted/20 border-b border-border/50 pb-4">
                <CardTitle className="text-lg">Store Identity</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 pt-6">
                <div className="grid gap-2">
                  <Label htmlFor="store-name">Store Name</Label>
                  <Input id="store-name" required maxLength={120} value={profile.name} onChange={(event) => update("name", event.target.value)} className="bg-muted/40 transition-all focus-visible:bg-background focus-visible:ring-primary" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="store-name-mr">Marathi version (optional)</Label>
                  <Input id="store-name-mr" lang="mr" maxLength={120} value={fieldValue(profile.name_mr)} onChange={(event) => update("name_mr", event.target.value)} className="bg-muted/40 transition-all focus-visible:bg-background" />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="store-tagline">Tagline</Label>
                  <Input
                    id="store-tagline"
                    maxLength={100}
                    value={fieldValue(profile.tagline)}
                    onChange={(event) => update("tagline", event.target.value)}
                    placeholder="Your neighborhood mart since 1998"
                    className="bg-muted/40 transition-all focus-visible:bg-background"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="store-tagline-mr">Marathi version (optional)</Label>
                  <Input
                    id="store-tagline-mr"
                    lang="mr"
                    maxLength={100}
                    value={fieldValue(profile.tagline_mr)}
                    onChange={(event) => update("tagline_mr", event.target.value)}
                    placeholder="तुमच्या परिसरातील विश्वासू मार्ट"
                    className="bg-muted/40 transition-all focus-visible:bg-background"
                  />
                </div>
                <div className="mt-2 flex flex-col gap-4 rounded-xl border border-border/60 bg-muted/20 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <div className="rounded-lg bg-background p-2 shadow-sm">
                      <LogoBadge logo_url={profile.logo_url} variant="footer" size="medium" show_placeholder />
                    </div>
                    <div>
                      <div className="font-semibold">Logo upload</div>
                      <p className="text-sm text-muted-foreground">Saved as a data URL for local use.</p>
                    </div>
                  </div>
                  <Label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground">
                    <ImageUp className="size-4" aria-hidden />
                    Upload Logo
                    <Input type="file" accept="image/*" className="sr-only" onChange={handleLogo} />
                  </Label>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
          >
            <Card className="overflow-hidden transition-all duration-300 hover:shadow-lg border-border/50 bg-card/40 backdrop-blur-md">
              <CardHeader className="bg-muted/20 border-b border-border/50 pb-4">
                <CardTitle className="text-lg">Contact Info</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 pt-6">
                <div className="grid gap-2">
                  <Label htmlFor="store-whatsapp">WhatsApp Number</Label>
                  <div className="flex overflow-hidden rounded-md border border-border/60 bg-muted/40 transition-colors focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
                    <span className="inline-flex items-center border-r border-border/60 bg-muted/50 px-3 text-sm font-semibold text-muted-foreground">+91</span>
                    <Input
                      id="store-whatsapp"
                      required
                      className="border-0 bg-transparent shadow-none focus-visible:ring-0"
                      value={profile.whatsapp_number.replace(/^\+91\s?/, "")}
                      onChange={(event) => update("whatsapp_number", `+91 ${event.target.value}`)}
                    />
                  </div>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="store-phone">Phone Number</Label>
                    <Input id="store-phone" value={fieldValue(profile.phone)} onChange={(event) => update("phone", event.target.value)} className="bg-muted/40 transition-all focus-visible:bg-background" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="store-email">Email</Label>
                    <Input id="store-email" type="email" value={fieldValue(profile.email)} onChange={(event) => update("email", event.target.value)} className="bg-muted/40 transition-all focus-visible:bg-background" />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="store-address">Store Address</Label>
                  <Textarea
                    id="store-address"
                    required
                    maxLength={250}
                    value={profile.address}
                    onChange={(event) => update("address", event.target.value)}
                    className="min-h-24 bg-muted/40 transition-all focus-visible:bg-background"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="store-address-mr">Marathi version (optional)</Label>
                  <Textarea
                    id="store-address-mr"
                    lang="mr"
                    maxLength={250}
                    value={fieldValue(profile.address_mr)}
                    onChange={(event) => update("address_mr", event.target.value)}
                    className="min-h-24 bg-muted/40 transition-all focus-visible:bg-background"
                  />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="store-city">City</Label>
                    <Input id="store-city" value={fieldValue(profile.city)} onChange={(event) => update("city", event.target.value)} className="bg-muted/40 transition-all focus-visible:bg-background" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="store-pincode">Pincode</Label>
                    <Input id="store-pincode" value={fieldValue(profile.pincode)} onChange={(event) => update("pincode", event.target.value)} className="bg-muted/40 transition-all focus-visible:bg-background" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        <div className="flex flex-col gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
          >
            <Card className="overflow-hidden transition-all duration-300 hover:shadow-lg border-border/50 bg-card/40 backdrop-blur-md">
              <CardHeader className="bg-muted/20 border-b border-border/50 pb-4">
                <CardTitle className="text-lg">Brand Colors</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 pt-6">
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="primary-color">Primary Color</Label>
                    <div className="flex items-center gap-3">
                      <div className="relative flex size-10 shrink-0 overflow-hidden rounded-md border border-border shadow-sm" style={{ backgroundColor: profile.primary_color }}>
                        <Input id="primary-color" type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" value={profile.primary_color} onChange={(event) => update("primary_color", event.target.value)} />
                      </div>
                      <Input value={profile.primary_color} onChange={(event) => update("primary_color", event.target.value)} className="font-mono uppercase bg-muted/40 transition-all focus-visible:bg-background" />
                    </div>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="accent-color">Accent Color</Label>
                    <div className="flex items-center gap-3">
                      <div className="relative flex size-10 shrink-0 overflow-hidden rounded-md border border-border shadow-sm" style={{ backgroundColor: profile.accent_color }}>
                        <Input id="accent-color" type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" value={profile.accent_color} onChange={(event) => update("accent_color", event.target.value)} />
                      </div>
                      <Input value={profile.accent_color} onChange={(event) => update("accent_color", event.target.value)} className="font-mono uppercase bg-muted/40 transition-all focus-visible:bg-background" />
                    </div>
                  </div>
                </div>
                <Button type="button" variant="outline" className="w-full text-sm font-semibold" onClick={resetColors}>
                  <RotateCcw className="mr-2 size-4" aria-hidden />
                  Reset to defaults
                </Button>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
          >
            <Card className="overflow-hidden transition-all duration-300 hover:shadow-lg border-border/50 bg-card/40 backdrop-blur-md">
              <CardHeader className="bg-muted/20 border-b border-border/50 pb-4">
                <CardTitle className="text-lg">Defaults</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 pt-6">
                <div className="grid gap-2">
                  <Label>Default Paper Size</Label>
                  <ToggleGroup value={[profile.default_paper_size]} onValueChange={(value) => update("default_paper_size", (value[0] ?? "A4") as StoreProfile["default_paper_size"])} variant="outline" className="justify-start">
                    {paperSizes.map((size) => (
                      <ToggleGroupItem key={size} value={size} aria-label={`Use ${size}`} className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                        {size}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
                <div className="grid gap-2">
                  <Label>Default Language</Label>
                  <ToggleGroup value={[profile.default_language]} onValueChange={(value) => update("default_language", (value[0] ?? "en") as StoreProfile["default_language"])} variant="outline" className="justify-start">
                    {languages.map((language) => (
                      <ToggleGroupItem key={language} value={language} aria-label={`Use ${language === "en" ? "English" : "Marathi"}`} className="px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                        {language === "en" ? "English" : "मराठी"}
                      </ToggleGroupItem>
                    ))}
                  </ToggleGroup>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="price-code">Price Code</Label>
                    <Input id="price-code" maxLength={4} value={profile.price_code} onChange={(event) => update("price_code", event.target.value)} className="bg-muted/40 transition-all focus-visible:bg-background" />
                  </div>
                  <div className="grid gap-2">
                    <Label>Currency</Label>
                    <Select value={profile.currency} onValueChange={(value) => update("currency", value as StoreCurrency)}>
                      <SelectTrigger className="w-full bg-muted/40 transition-all focus:bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {currencies.map((currency) => (
                            <SelectItem key={currency} value={currency}>
                              {currency}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.5 }}
          >
            <Card className="overflow-hidden transition-all duration-300 hover:shadow-lg border-border/50 bg-card/40 backdrop-blur-md">
              <CardHeader className="bg-muted/20 border-b border-border/50 pb-4">
                <CardTitle className="text-lg">Disclaimer Text</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 pt-6">
                <Textarea 
                  maxLength={300} 
                  value={profile.disclaimer} 
                  onChange={(event) => update("disclaimer", event.target.value)} 
                  className="min-h-24 bg-muted/40 transition-all focus-visible:bg-background text-sm"
                />
                <div className="text-right text-xs font-medium text-muted-foreground">{profile.disclaimer.length}/300 characters</div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>

      <motion.div 
        className="sticky bottom-0 flex justify-end border-t border-border/50 bg-background/80 py-4 backdrop-blur-xl"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, duration: 0.5 }}
      >
        <Button type="submit" size="lg" className="transition-all hover:scale-105 hover:shadow-[0_0_20px_rgba(var(--primary),0.3)] bg-primary text-primary-foreground font-semibold">
          <Save aria-hidden className="mr-2" />
          Save Store Settings
        </Button>
      </motion.div>
    </motion.form>
  )
}
