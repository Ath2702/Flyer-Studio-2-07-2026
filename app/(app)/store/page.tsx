"use client"

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react"
import { AlertCircle, ImageUp, RotateCcw, Save } from "lucide-react"
import { toast } from "sonner"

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
  const profileDirtyRef = useRef(false)
  const missingFields = getMissingStoreProfileFields(profile)
  const profileComplete = missingFields.length === 0

  useEffect(() => {
    setProfile(getStoreProfile())
    setProfileLoaded(true)
    void loadStoreProfileFromSupabase().then((remote) => {
      if (!remote || profileDirtyRef.current) return
      const merged = saveStoreProfile(remote)
      setProfile(merged)
    }).catch(() => {})
  }, [])

  function update<K extends keyof StoreProfile>(key: K, value: StoreProfile[K]) {
    profileDirtyRef.current = true
    setProfile((current) => ({ ...current, [key]: value }))
  }

  async function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    try {
      const imageUrl = await fileToOptimizedDataUrl(file, { maxDimension: 512, quality: 0.86 })
      if (!imageUrl) {
        toast.error("Could not process this image. Try a smaller file or a different format.")
        return
      }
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
    <form onSubmit={handleSubmit} className="stagger-reveal mx-auto flex max-w-5xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-black">Store Settings</h1>
        <p className="text-sm text-muted-foreground">Your profile auto-fills flyer headers, footers, colors, and defaults.</p>
      </div>

      {profileLoaded && !profileComplete ? (
        <Alert data-testid="store-setup-warning" className="border-yellow-200 bg-yellow-50 text-yellow-950">
          <AlertCircle aria-hidden className="size-4" />
          <AlertTitle>Set up store before live flyers</AlertTitle>
          <AlertDescription className="text-yellow-900">
            Missing: {missingFields.map((field) => field.label).join(", ")}. These details keep exported flyers from showing placeholders.
          </AlertDescription>
        </Alert>
      ) : null}

      <Card className="shadow-sm transition-shadow duration-300 hover:shadow-md">
        <CardHeader>
          <CardTitle>Store Identity</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="store-name">Store Name</Label>
            <Input id="store-name" data-testid="store-name" required maxLength={120} value={profile.name} onChange={(event) => update("name", event.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="store-name-mr">Marathi version (optional)</Label>
            <Input id="store-name-mr" lang="mr" maxLength={120} value={fieldValue(profile.name_mr)} onChange={(event) => update("name_mr", event.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="store-tagline">Tagline</Label>
            <Input
              id="store-tagline"
              maxLength={100}
              value={fieldValue(profile.tagline)}
              onChange={(event) => update("tagline", event.target.value)}
              placeholder="Your neighborhood mart since 1998"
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
            />
          </div>
          <div className="flex flex-col gap-3 rounded-[8px] border p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <LogoBadge logo_url={profile.logo_url} variant="footer" size="medium" show_placeholder />
              <div>
                <div className="font-semibold">Logo upload</div>
                <p className="text-sm text-muted-foreground">Saved as a data URL for local use and future sync.</p>
              </div>
            </div>
            <Label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted">
              <ImageUp aria-hidden />
              Upload Logo
              <Input type="file" accept="image/*" className="sr-only" onChange={handleLogo} />
            </Label>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm transition-shadow duration-300 hover:shadow-md">
        <CardHeader>
          <CardTitle>Contact Info</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="store-whatsapp">WhatsApp Number</Label>
            <div className="flex rounded-lg border bg-background">
              <span className="inline-flex items-center border-r px-3 text-sm font-semibold text-muted-foreground">+91</span>
              <Input
                id="store-whatsapp"
                data-testid="store-whatsapp"
                required
                className="border-0 shadow-none focus-visible:ring-0"
                value={profile.whatsapp_number.replace(/^\+91\s?/, "")}
                onChange={(event) => update("whatsapp_number", `+91 ${event.target.value}`)}
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="store-phone">Phone Number</Label>
              <Input id="store-phone" data-testid="store-phone" value={fieldValue(profile.phone)} onChange={(event) => update("phone", event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="store-email">Email</Label>
              <Input id="store-email" type="email" value={fieldValue(profile.email)} onChange={(event) => update("email", event.target.value)} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="store-address">Store Address</Label>
            <Textarea
              id="store-address"
              data-testid="store-address"
              required
              maxLength={250}
              value={profile.address}
              onChange={(event) => update("address", event.target.value)}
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
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="store-city">City</Label>
              <Input id="store-city" value={fieldValue(profile.city)} onChange={(event) => update("city", event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="store-pincode">Pincode</Label>
              <Input id="store-pincode" value={fieldValue(profile.pincode)} onChange={(event) => update("pincode", event.target.value)} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-sm transition-shadow duration-300 hover:shadow-md">
        <CardHeader>
          <CardTitle>Brand Colors</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="primary-color">Primary Color</Label>
              <div className="flex gap-2">
                <Input id="primary-color" data-testid="store-primary-color" type="color" className="size-10 p-1" value={profile.primary_color} onChange={(event) => update("primary_color", event.target.value)} />
                <Input value={profile.primary_color} onChange={(event) => update("primary_color", event.target.value)} />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="accent-color">Accent Color</Label>
              <div className="flex gap-2">
                <Input id="accent-color" data-testid="store-accent-color" type="color" className="size-10 p-1" value={profile.accent_color} onChange={(event) => update("accent_color", event.target.value)} />
                <Input value={profile.accent_color} onChange={(event) => update("accent_color", event.target.value)} />
              </div>
            </div>
          </div>
          <Button type="button" variant="link" className="w-fit px-0" onClick={resetColors}>
            <RotateCcw aria-hidden />
            Reset to {APP_BRAND.shortName} defaults
          </Button>
        </CardContent>
      </Card>

      <Card className="shadow-sm transition-shadow duration-300 hover:shadow-md">
        <CardHeader>
          <CardTitle>Defaults</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-2">
            <Label>Default Paper Size</Label>
            <ToggleGroup value={[profile.default_paper_size]} onValueChange={(value) => update("default_paper_size", (value[0] ?? "A4") as StoreProfile["default_paper_size"])} variant="outline" spacing={0}>
              {paperSizes.map((size) => (
                <ToggleGroupItem key={size} value={size} aria-label={`Use ${size}`}>
                  {size}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="grid gap-2">
            <Label>Default Flyer Language</Label>
            <ToggleGroup value={[profile.default_language]} onValueChange={(value) => update("default_language", (value[0] ?? "en") as StoreProfile["default_language"])} variant="outline" spacing={0}>
              {languages.map((language) => (
                <ToggleGroupItem key={language} value={language} aria-label={`Use ${language === "en" ? "English" : "Marathi"}`}>
                  {language === "en" ? "English" : "मराठी"}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="price-code">Default Price Code</Label>
              <Input id="price-code" maxLength={4} value={profile.price_code} onChange={(event) => update("price_code", event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label>Currency</Label>
              <Select value={profile.currency} onValueChange={(value) => update("currency", value as StoreCurrency)}>
                <SelectTrigger className="w-full">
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

      <Card className="shadow-sm transition-shadow duration-300 hover:shadow-md">
        <CardHeader>
          <CardTitle>Disclaimer Text</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Textarea maxLength={300} value={profile.disclaimer} onChange={(event) => update("disclaimer", event.target.value)} />
          <div className="text-right text-xs text-muted-foreground">{profile.disclaimer.length}/300 characters</div>
        </CardContent>
      </Card>

      <div className="sticky bottom-0 flex justify-end border-t bg-background/95 py-4 backdrop-blur">
        <Button type="submit" size="lg" data-testid="save-store">
          <Save aria-hidden />
          Save Store Settings
        </Button>
      </div>
    </form>
  )
}
