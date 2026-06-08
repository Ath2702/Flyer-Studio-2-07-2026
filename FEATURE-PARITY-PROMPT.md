# FEATURE PARITY PROMPT — close the gap with Flyerworks

Paste this into Codex CLI as a single task. Closes four real gaps the client will notice:

1. **Store Settings module** — owner enters name/logo/address/contact ONCE; auto-fills into every flyer header and footer. No re-typing.
2. **Themed templates with rich AI hero artwork** — replace bland gradient cards with full themed designs (Monsoon, Cricket Match, Diwali, School Essentials, etc.). Use Pollinations.ai for hero banner images.
3. **AI Template Generator** — owner types a theme ("Diwali Sale", "Cricket Match", "Eid Special"), Gemini generates a new template instantly (title, subtitle, colors, hero artwork). New themed flyers in 30 seconds, no designer needed.
4. **Edit Product modal feature parity with Flyerworks** — verify the full modal (Live Preview + Visibility toggles + Percentage/SAVE/Custom radio + three size sliders) actually works as specified.

---

## FIX 1 — Store Settings module (the auto-fill system)

### 1a. The store profile page — `app/(app)/store/page.tsx`

Rebuild as a comprehensive form with these sections:

**Section A — Store Identity**
- Store Name (text, required, max 120)
- Tagline (optional, max 100) — e.g. "Your neighborhood mart since 1998"
- Logo upload — file picker → reads to dataUrl → saves to localStorage AND any future Supabase wire-up. Preview shown next to upload button. Default fallback: Alphenta logo.

**Section B — Contact Info**
- WhatsApp Number (text, required) — with `+91` prefix indicator
- Phone Number (optional)
- Email (optional)
- Store Address (textarea, required, max 250)
- City + Pincode (two fields side by side)

**Section C — Brand Colors**
- Primary Color (color picker + hex input, default `#ED1648`)
- Accent Color (color picker + hex input, default `#FFD700`)
- "Reset to Alphenta defaults" link button

**Section D — Defaults**
- Default Paper Size (A5 / A4 / A3 segmented)
- Default Price Code (text, max 4 chars) — "MRP" / "BRP" / "₹" — shown next to prices on flyers
- Currency (select dropdown: INR / USD / AED / GBP)

**Section E — Disclaimer text**
- Multi-line textarea, max 300 chars
- Default: "Offers valid during the specified dates. Prices subject to change. While stocks last. Images for illustration only."
- Auto-appended to every flyer footer

### 1b. Persistence — `lib/store-profile.ts`

```ts
"use client";

export interface StoreProfile {
  name: string;
  tagline?: string;
  logo_url?: string;
  whatsapp_number: string;
  phone?: string;
  email?: string;
  address: string;
  city?: string;
  pincode?: string;
  primary_color: string;
  accent_color: string;
  default_paper_size: "A5" | "A4" | "A3";
  price_code: string;
  currency: "INR" | "USD" | "AED" | "GBP";
  disclaimer: string;
}

const KEY = "shelfsnap_store_profile_v1";

const DEFAULT_PROFILE: StoreProfile = {
  name: "My Store",
  whatsapp_number: "+91 ",
  address: "",
  primary_color: "#ED1648",
  accent_color: "#FFD700",
  default_paper_size: "A4",
  price_code: "MRP",
  currency: "INR",
  disclaimer: "Offers valid during the specified dates. Prices subject to change. While stocks last. Images for illustration only.",
};

export function getStoreProfile(): StoreProfile {
  if (typeof window === "undefined") return DEFAULT_PROFILE;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_PROFILE, ...JSON.parse(raw) } : DEFAULT_PROFILE;
  } catch { return DEFAULT_PROFILE; }
}

export function saveStoreProfile(profile: Partial<StoreProfile>) {
  const current = getStoreProfile();
  const merged = { ...current, ...profile };
  localStorage.setItem(KEY, JSON.stringify(merged));
  window.dispatchEvent(new Event("store-profile-changed"));
  return merged;
}

export function useStoreProfile() {
  const [profile, setProfile] = React.useState<StoreProfile>(getStoreProfile);
  React.useEffect(() => {
    const handler = () => setProfile(getStoreProfile());
    window.addEventListener("store-profile-changed", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("store-profile-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return profile;
}
```

Add `import React from "react";` at top.

### 1c. Auto-fill into every flyer

Every flyer template's header/footer must read from `useStoreProfile()` and use those values automatically. When the owner edits the flyer, they can override per-flyer, but the defaults come from their store profile.

In every `components/flyer-templates/*.tsx` component, wherever you currently see hardcoded "GreenBasket Supermarket" or placeholder address — replace with `{store.name}`, `{store.address}`, `{store.whatsapp_number}`, etc. The Studio editor passes `store` from `useStoreProfile()`.

### 1d. Banner prompt on first visit

If `getStoreProfile().address === ""` (empty), show a yellow banner at the top of `/templates`:
- "Add your store info first → flyers auto-fill your logo, address, and contact."
- Button: "Set up store" → links to `/store`
- Dismissible (saves dismiss state to localStorage)

---

## FIX 2 — Themed templates with rich AI hero artwork

The current templates look bland (orange-red gradients with bold text). Flyerworks has fully themed flyers with real artwork (Monsoon Mega Savings has a shopping cart with umbrella; Stock Up Big Match has a stadium; etc.).

### 2a. Add `hero_image_url` to every template

Update the `templates` table seed (and corresponding TS sample data) to include a `hero_image_url` field per template. Generate using Pollinations.ai with theme-specific prompts.

In `lib/sample-templates.ts` (create if missing, otherwise update):

```ts
import { getProductImageUrl } from "./sample-images";

// Pollinations.ai hero-image helper with widescreen banner sizing
function heroImage(prompt: string): string {
  const seed = Array.from(prompt).reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0);
  const encoded = encodeURIComponent(prompt + ", cinematic supermarket flyer banner, vibrant, photo-realistic, professional advertising");
  return `https://image.pollinations.ai/prompt/${encoded}?width=1200&height=600&nologo=true&seed=${Math.abs(seed) % 1_000_000}`;
}

export const sampleTemplates = [
  {
    slug: "weekend-big-deals",
    name: "Weekend Big Deals",
    description: "Bold red and gold 3×2 grid for six fast-moving offers.",
    product_slots: 6,
    category: "weekend-offer",
    tags: ["trending", "weekend"],
    badges: ["hot"],
    hero_image_url: heroImage("WEEKEND BIG DEALS bold typography, red gold burst, fireworks, sale banner"),
    color_palette: { primary: "#E11D2A", accent: "#FFD700" },
  },
  {
    slug: "festival-mega-sale",
    name: "Festival Mega Sale",
    description: "Gold and maroon festival flyer with four premium slots.",
    product_slots: 4,
    category: "festival",
    tags: ["festival", "trending"],
    badges: ["hot", "trending"],
    hero_image_url: heroImage("FESTIVAL MEGA SALE diwali diya lights, gold maroon, indian celebration, fireworks burst"),
    color_palette: { primary: "#9C1C1C", accent: "#F2A40D" },
  },
  {
    slug: "monsoon-mega-savings",
    name: "Monsoon Mega Savings",
    description: "Rainy season grocery deals with umbrella and shopping cart hero.",
    product_slots: 15,
    category: "trending",
    tags: ["seasonal", "monsoon"],
    badges: ["trending"],
    hero_image_url: heroImage("MONSOON MEGA SAVINGS green typography, umbrella, shopping cart with groceries, rainy day, vibrant green"),
    color_palette: { primary: "#3E7C2E", accent: "#FFD700" },
  },
  {
    slug: "big-match-cricket",
    name: "Stock Up Big Match",
    description: "Cricket-themed snack and beverage flyer.",
    product_slots: 8,
    category: "limited-time",
    tags: ["sports", "cricket"],
    badges: ["hot"],
    hero_image_url: heroImage("STOCK UP FOR THE BIG MATCH cricket stadium lights, trophy, snacks bottles ball, gold red"),
    color_palette: { primary: "#C8102E", accent: "#FFB81C" },
  },
  {
    slug: "snack-up-chill-out",
    name: "Snack Up Chill Out",
    description: "Football and chill flyer for snacks and beverages.",
    product_slots: 10,
    category: "weekend-offer",
    tags: ["sports"],
    badges: ["hot"],
    hero_image_url: heroImage("SNACK UP CHILL OUT CHEER LOUD football stadium TV snacks beverages party"),
    color_palette: { primary: "#003F87", accent: "#FFCC00" },
  },
  {
    slug: "school-essentials",
    name: "Mega School Essentials Drop",
    description: "Back-to-school flyer for stationery, snacks, and tiffin items.",
    product_slots: 12,
    category: "new",
    tags: ["school", "kids"],
    badges: ["new"],
    hero_image_url: heroImage("MEGA SCHOOL ESSENTIALS DROP backpacks notebooks pencils tiffin box, colorful purple blue gradient"),
    color_palette: { primary: "#6D28D9", accent: "#F472B6" },
  },
  {
    slug: "fresh-today",
    name: "Fresh Today",
    description: "Green daily-fresh layout for fruits and vegetables.",
    product_slots: 8,
    category: "best-picks",
    tags: ["fresh", "daily"],
    badges: ["new"],
    hero_image_url: heroImage("FRESH TODAY vibrant green fruits vegetables farmers market, sun rays, today only badge"),
    color_palette: { primary: "#16A34A", accent: "#FFFFFF" },
  },
  {
    slug: "weekly-essentials",
    name: "Weekly Essentials",
    description: "Clean white 4×3 flyer for staple grocery runs.",
    product_slots: 12,
    category: "weekend-offer",
    tags: ["weekly"],
    badges: [],
    hero_image_url: heroImage("WEEKLY ESSENTIALS clean white background, grocery basket overhead view, minimalist"),
    color_palette: { primary: "#1F2937", accent: "#FBBF24" },
  },
  {
    slug: "fish-so-fresh",
    name: "Fish So Fresh",
    description: "Seafood-focused flyer with fish market hero.",
    product_slots: 4,
    category: "best-picks",
    tags: ["seafood"],
    badges: ["hot"],
    hero_image_url: heroImage("FISH SO FRESH fish market display fresh seafood salmon prawns, ice bed, navy blue"),
    color_palette: { primary: "#1E3A8A", accent: "#06B6D4" },
  },
  {
    slug: "combo-pack",
    name: "Combo Pack",
    description: "Three-product bundle with plus signs and bundle pricing.",
    product_slots: 3,
    category: "combo-offer",
    tags: ["combo", "bundle"],
    badges: ["trending"],
    hero_image_url: heroImage("COMBO PACK three products bundled with plus signs, orange gradient burst, save badge"),
    color_palette: { primary: "#EA580C", accent: "#FBBF24" },
  },
  {
    slug: "single-hero-deal",
    name: "Single Hero Deal",
    description: "One XL product, deal-of-the-week pill.",
    product_slots: 1,
    category: "limited-time",
    tags: ["hero", "deal"],
    badges: ["hot"],
    hero_image_url: heroImage("DEAL OF THE WEEK single hero product spotlight, dramatic lighting, premium feel"),
    color_palette: { primary: "#7C2D12", accent: "#FBBF24" },
  },
  {
    slug: "double-the-delight",
    name: "Double The Delight",
    description: "Buy more save more flyer with half-price hook.",
    product_slots: 4,
    category: "combo-offer",
    tags: ["combo"],
    badges: ["hot", "trending"],
    hero_image_url: heroImage("DOUBLE THE DELIGHT HALF THE PRICE rice oil grocery bundle, red yellow burst"),
    color_palette: { primary: "#DC2626", accent: "#FEF08A" },
  },
];
```

### 2b. Templates browser cards now use the hero image

Update `components/templates-browser/TemplateCard.tsx`:

```tsx
<div className="aspect-[16/10] relative overflow-hidden bg-muted">
  <img
    src={template.hero_image_url}
    alt={template.name}
    loading="lazy"
    className="w-full h-full object-cover"
  />
  <div className="absolute top-3 left-3 flex gap-2">
    {template.badges.includes("trending") && (
      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-600 text-white text-xs font-medium">
        <TrendingUp className="h-3 w-3" /> Trending
      </span>
    )}
  </div>
  <div className="absolute top-3 right-3 flex gap-2">
    {template.badges.includes("hot") && (
      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-purple-600 text-white text-xs font-medium">
        <Flame className="h-3 w-3" /> Hot
      </span>
    )}
    {template.badges.includes("new") && (
      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-xs font-medium">
        <Sparkles className="h-3 w-3" /> New
      </span>
    )}
  </div>
</div>
<div className="p-4">
  <h3 className="font-semibold text-base">{template.name}</h3>
  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{template.description}</p>
</div>
```

### 2c. Flyer templates use the hero image as header background

In the actual flyer-template React components, the top hero area (currently a CSS-only gradient + bold text) should use the template's `hero_image_url` as a background, with text overlaid via absolute positioning:

```tsx
<header className="relative h-48 overflow-hidden rounded-t-lg">
  <img
    src={template.hero_image_url}
    alt=""
    className="absolute inset-0 w-full h-full object-cover"
  />
  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-black/20" />
  <div className="relative h-full flex flex-col justify-end p-6 text-white">
    <h1 className="text-3xl font-black uppercase tracking-tight drop-shadow-lg">{title}</h1>
    <p className="text-sm opacity-90">{subtitle}</p>
  </div>
</header>
```

The owner can replace the hero image via Right Panel → Image Settings → Header Background → "Upload Header Image".

---

## FIX 3 — AI Template Generator (Gemini API)

Lets the owner type a theme and generate a brand-new template in 30 seconds.

### 3a. Get a free Gemini API key

The user (you) needs to do this once outside Codex:
1. Go to https://aistudio.google.com/app/apikey
2. Sign in with Google
3. Click "Create API key"
4. Copy the key
5. Add to `.env.local`: `GEMINI_API_KEY=your_key_here`

Add to `.env.example`:
```
GEMINI_API_KEY=
```

Free tier: 15 requests/minute, 1500/day. Way more than needed.

### 3b. API route — `app/api/generate-template/route.ts`

```ts
import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

interface GenerateRequest {
  theme: string;          // "Diwali Sale", "Cricket Match", "Eid Special"
  productSlots?: number;  // default 6
}

interface TemplateBlueprint {
  name: string;
  slug: string;
  description: string;
  title: string;           // headline shown on the flyer
  subtitle: string;
  category: string;
  tags: string[];
  primary_color: string;   // hex
  accent_color: string;    // hex
  hero_image_prompt: string; // for Pollinations
  badges: ("hot" | "trending" | "new")[];
}

export async function POST(req: NextRequest) {
  const { theme, productSlots = 6 } = (await req.json()) as GenerateRequest;
  if (!theme?.trim()) return NextResponse.json({ error: "Theme required" }, { status: 400 });

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });

  const prompt = `You are designing a supermarket flyer template. Generate a JSON blueprint for a flyer themed around: "${theme}".
Return ONLY raw JSON matching this TypeScript interface — no markdown, no commentary:

interface Blueprint {
  name: string;                  // template name, e.g. "Diwali Mega Sale"
  slug: string;                  // kebab-case unique slug, e.g. "diwali-mega-sale"
  description: string;           // 1 sentence describing the flyer
  title: string;                 // headline on the flyer in ALL CAPS, e.g. "DIWALI MEGA SALE"
  subtitle: string;              // sub-headline, e.g. "Festive offers on every aisle"
  category: "festival" | "weekend-offer" | "combo-offer" | "limited-time" | "trending" | "best-picks" | "new";
  tags: string[];                // 2-4 short tags
  primary_color: string;         // hex
  accent_color: string;          // hex, contrasting
  hero_image_prompt: string;     // 1-2 sentences describing the hero banner artwork for a supermarket flyer with this theme. Include theme-specific imagery, colors, mood.
  badges: ("hot"|"trending"|"new")[];
}

The colors should match the theme's vibe (e.g. Diwali = gold + maroon; Monsoon = green + yellow; Cricket = blue + gold).
The hero_image_prompt should be vivid and specific so an AI image generator can produce a great banner.`;

  const geminiRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
      }),
    }
  );
  if (!geminiRes.ok) {
    const err = await geminiRes.text();
    return NextResponse.json({ error: "Gemini error", details: err }, { status: 502 });
  }
  const data = await geminiRes.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return NextResponse.json({ error: "Empty response from Gemini" }, { status: 502 });

  let blueprint: TemplateBlueprint;
  try { blueprint = JSON.parse(text); }
  catch { return NextResponse.json({ error: "Gemini returned invalid JSON", raw: text }, { status: 502 }); }

  // Convert hero_image_prompt → Pollinations URL
  const seed = Array.from(blueprint.slug).reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0);
  const heroUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(blueprint.hero_image_prompt + ", cinematic supermarket flyer banner, vibrant, photo-realistic, professional advertising")}?width=1200&height=600&nologo=true&seed=${Math.abs(seed) % 1_000_000}`;

  return NextResponse.json({
    ...blueprint,
    hero_image_url: heroUrl,
    product_slots: productSlots,
  });
}
```

### 3c. UI — "Generate with AI" button on `/templates`

Top of the templates browser, above the search bar, add a primary banner:

```tsx
import { Sparkles, Loader2 } from "lucide-react";

function AiTemplateGenerator() {
  const [theme, setTheme] = useState("");
  const [loading, setLoading] = useState(false);

  async function generate() {
    if (!theme.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/generate-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme, productSlots: 6 }),
      });
      const blueprint = await res.json();
      if (!res.ok) throw new Error(blueprint.error);
      // Save to localStorage (templates table will pick up in production)
      const saved = JSON.parse(localStorage.getItem("ai_templates") ?? "[]");
      saved.unshift(blueprint);
      localStorage.setItem("ai_templates", JSON.stringify(saved));
      window.dispatchEvent(new Event("templates-changed"));
      toast.success(`Created "${blueprint.name}" — find it at the top of the list`);
      setTheme("");
    } catch (e: any) {
      toast.error(e.message ?? "Generation failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl p-6 bg-gradient-to-br from-purple-600 to-pink-600 text-white shadow-lg mb-8">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles className="h-5 w-5" />
        <h3 className="font-bold text-lg">Generate a new template with AI</h3>
      </div>
      <p className="text-sm text-white/80 mb-4">Type any theme and we'll create a custom flyer template in seconds — colors, copy, hero artwork.</p>
      <div className="flex gap-3">
        <input
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          placeholder='e.g. "Diwali Mega Sale", "Eid Special", "IPL Match Day"'
          className="flex-1 h-11 px-4 rounded-lg bg-white/20 backdrop-blur placeholder-white/60 text-white border border-white/30 focus:outline-none focus:ring-2 focus:ring-white"
          disabled={loading}
        />
        <button
          onClick={generate}
          disabled={loading || !theme.trim()}
          className="px-6 h-11 rounded-lg bg-white text-purple-600 font-semibold disabled:opacity-50 hover:bg-white/95 transition flex items-center gap-2"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {loading ? "Generating…" : "Generate"}
        </button>
      </div>
      <p className="text-xs text-white/60 mt-3">Powered by Gemini · Hero artwork by Pollinations · Free</p>
    </div>
  );
}
```

The new template:
- Appears at the top of the templates grid immediately
- Persists across refreshes (localStorage)
- Click it → opens studio with auto-applied colors, title, subtitle, hero artwork

### 3d. Templates list merges built-in + AI-generated

In the templates browser, load templates as:
```ts
const builtIn = sampleTemplates;
const aiGenerated = JSON.parse(localStorage.getItem("ai_templates") ?? "[]");
const all = [...aiGenerated, ...builtIn];
```

AI-generated templates show a small **AI** badge in the corner of their card.

---

## FIX 4 — Edit Product modal — EXACT Flyerworks parity

Rebuild `components/product-editor/EditProductDialog.tsx` to match the Flyerworks reference exactly. The previous spec was incomplete. Use these precise specifications.

### 4a. Modal shell

- Open via shadcn `<Dialog>` + `<DialogContent>` (full backdrop + portal, never inline)
- Width: `max-w-4xl w-[95vw]`, rounded-2xl, no internal padding on the DialogContent (sections control their own padding)
- Two-column flex layout, fixed grid: **left 38% (Live Preview), right 62% (Settings)**
- Max height `90vh`, body scrolls inside each column independently
- Header at top: "Edit Product" h2 + close X button (top-right)

### 4b. LEFT COLUMN — Live Preview pane

Vertical stack with these EXACT elements in this order:

**1. "Live Preview" label** — `text-sm font-medium text-foreground mb-2`, centered

**2. Preview card** — dashed border `border-2 border-dashed border-primary/30`, rounded-xl, padding p-4, light blue tint background `bg-blue-50/30`
- Inside: mini ProductCard at fixed size (~220px wide) showing the current state
- Price badge overlaid TOP-LEFT of product image (red rounded pill, white text, font-black) — matches Flyerworks: the badge sits on the corner of the image, not above/below
- Product name shown below image in `font-semibold text-sm` centered
- The whole preview re-renders within 100ms of any control change

**3. "✨ Updates in real-time"** — small muted text, centered, mt-2

**4. Image Scale slider** — NEW, was missing
- Label row: "Image Scale" on left, current value "100%" on right (e.g. "100%")
- Slider: range `50%` to `150%`, step `5`, default `100`
- Tick marks below: `50%   100%   150%`
- Controls how big the product image renders within its card on the flyer
- Sub-text: none (label is enough)

**5. Product Name field**
- Label "Product Name"
- shadcn Input with current name
- Char counter under right side: `{value.length}/100 characters` in `text-xs text-muted-foreground`
- max length 100

**6. Price field**
- Label "Price"
- shadcn Input type="number"

**7. MRP (Optional) field**
- Label "MRP (Optional)"
- shadcn Input type="number", placeholder `0.00`

All fields in left column are stacked with `space-y-4`.

### 4c. RIGHT COLUMN — Settings cards

Scrollable container with `space-y-4 p-6`. Four cards in this order:

**CARD 1 — Visibility Settings** (white bg, regular border)
- Heading: "Visibility Settings" in `font-semibold text-base mb-4`
- Three rows, each with shadcn `<Switch>` on the LEFT and label on the RIGHT (this is reverse of typical — match Flyerworks layout):
  - `[Switch] Price`
  - `[Switch] MRP Label`
  - `[Switch] Offer Badge`
- Each toggle defaults to ON
- Layout: `flex items-center gap-3` per row, `space-y-3` between rows

**CARD 2 — Offer Badge Settings** (subtle blue tint: `bg-blue-50/40`, `border-blue-100`)
- Heading: "Offer Badge Settings"
- shadcn RadioGroup with 3 options in a single row: **Percentage** (default) / **SAVE** / **Custom**
- Each option rendered as `flex items-center gap-2 cursor-pointer` with a real radio circle on left + label on right (NOT card-style, just simple radio + label inline, three across with gap)
- Below the radios: explainer text `text-xs text-muted-foreground mt-2`
  - If Percentage selected: "Discount percentage will be auto-calculated from MRP and Price"
  - If SAVE selected: "Shows the rupee amount saved (MRP − Price)"
  - If Custom selected: shows a text input "Custom badge text" with placeholder `e.g. FLAT 30% OFF`
- If Percentage selected AND MRP is empty/0 → amber warning card below:
  - `flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm mt-3`
  - AlertTriangle icon + "MRP required to calculate discount percentage"
- **Offer Badge Size slider** — IMPORTANT: range is `-100%` to `+100%`, step `25`, NOT -40 to +40
  - Label row: "Offer Badge Size: Normal" (when value=0) / "Offer Badge Size: +25%" / etc.
  - Slider with tick marks below at: `-100% -75% -50% -25% 0% +25% +50% +75% +100%`
  - Sub-text below slider: "Adjust the size of the offer badge"
- Spacing: `space-y-4` between sub-sections in this card

**CARD 3 — Pricing Container Settings** (yellow tint: `bg-amber-50/50`, `border-amber-100`)
- Heading: "Pricing Container Settings"
- **Container Style Override dropdown** — NEW, was missing
  - Label: "Container Style Override"
  - shadcn `<Select>` with options:
    - "Use Global Default" (default)
    - "Compact Pill"
    - "Boxed"
    - "Floating Badge"
    - "Strikethrough Stack"
  - Sub-text: `text-xs text-muted-foreground mt-1`: "Override the global pricing style for this specific product."
- **Pricing Container Size slider** — range `-40%` to `+40%`, step `5`
  - Label row: "Pricing Container Size: Normal" (when value=0) / `"Pricing Container Size: +10%"` etc.
  - Tick marks: `-40% -30% -20% -10% 0% +10% +20% +30% +40%`
  - Sub-text: "Reduce pricing container size to make more room for product images"

**CARD 4 — Product Name Settings** (green tint: `bg-emerald-50/50`, `border-emerald-100`)
- Heading: "Product Name Settings"
- **Font Size slider** — range `-100%` to `+100%`, step `25`
  - Label row: "Font Size: Normal" (when value=0) / `"Font Size: +50%"` etc.
  - Tick marks: `-100% -75% -50% -25% 0% +25% +50% +75% +100%`
  - Sub-text: "Adjust the font size of the product name"

### 4d. Slider component conventions (apply to all sliders in the modal)

Build/reuse a single `<LabeledSlider>` component that handles:
- Top row: label on left, current value on right (e.g. "Offer Badge Size" → "Normal" if 0 else `${sign}${value}%`)
- shadcn `<Slider>` underneath
- Tick marks row below the slider track, evenly spaced
- Sub-text row below ticks (optional)

```tsx
function valueLabel(v: number): string {
  if (v === 0) return "Normal";
  return v > 0 ? `+${v}%` : `${v}%`;
}
```

### 4e. Footer

Sticky bottom row inside the DialogContent: `border-t p-4 flex justify-end gap-3 bg-background`
- Cancel (variant=ghost) → closes dialog without saving
- Save Changes (variant=default, primary color) → writes to `flyer.product_states[index]` and closes

### 4f. State shape (`product_states[i]`)

```ts
{
  productId: string,
  positionIndex: number,
  override: {
    name?: string,
    sale_price?: number,
    regular_price?: number,
    image_url?: string,
    image_scale_pct?: number,         // NEW — 50..150
  },
  visibility: {
    show_price: boolean,
    show_mrp_label: boolean,
    show_offer_badge: boolean,
  },
  offer_badge: {
    type: "percentage" | "save" | "custom",
    custom_text?: string,
    size_pct: number,                  // -100..+100  (was -40..+40)
  },
  pricing_container: {
    style_override: "default" | "compact-pill" | "boxed" | "floating-badge" | "strikethrough-stack",
    size_pct: number,                  // -40..+40
  },
  name_font_size_pct: number,          // -100..+100
}
```

Whenever the modal opens for a product without existing state, initialize with defaults matching the Flyerworks shown defaults (all switches ON, Percentage selected, all sliders at 0, Image Scale at 100, Container Style at "default").

### 4g. Live preview must reflect every control instantly

The mini ProductCard in the left column re-reads ALL state on every change:
- Visibility toggles hide/show their elements
- Badge type switches between `25% OFF` / `SAVE ₹15` / custom text
- Badge size scales the badge: `transform: scale(${1 + value/100})` (so -100% = scale 0, +100% = scale 2x)
- Pricing container size scales the price pill: `transform: scale(${1 + value/100})` (range -40..+40 → 0.6 to 1.4)
- Name font size scales the name: `font-size: ${1 + value/100}em`
- Image scale scales just the product image: `transform: scale(${value/100})` (50..150 → 0.5x to 1.5x)
- Container style override changes the price pill rendering (compact-pill = small rounded, boxed = square w/ border, floating-badge = floating top-right, strikethrough-stack = MRP above with strikethrough)

### 4h. Acceptance check for this modal

Open any product → modal renders with:
- [ ] Live Preview card with badge overlaid top-left of image
- [ ] "Updates in real-time" caption
- [ ] Image Scale slider with 100% default and 50%-150% range
- [ ] Product Name with `X/100 characters` counter
- [ ] Price + MRP fields
- [ ] Visibility Settings: 3 switches (Price, MRP Label, Offer Badge), all defaulting ON
- [ ] Offer Badge Settings: Percentage/SAVE/Custom radios + helper text + amber warning if MRP empty + slider -100/+100 with "Normal" label at 0
- [ ] Pricing Container Settings: Container Style Override dropdown + slider -40/+40
- [ ] Product Name Settings: Font Size slider -100/+100
- [ ] Cancel + Save Changes footer buttons
- [ ] Save persists to flyer.product_states; reopen shows saved state

---

## ACCEPTANCE CRITERIA

1. Visit `/store` — sees full form with Identity / Contact / Brand Colors / Defaults / Disclaimer sections. Filling in and saving persists across page refreshes.
2. Visit `/templates` (with store info filled in) — every template card shows a real Pollinations-generated hero banner, NOT a flat gradient.
3. AI Template Generator banner visible at top of `/templates`. Typing "Diwali Sale" + clicking Generate creates a new template that appears at the top of the grid with proper colors and hero artwork within ~10 seconds.
4. Open any flyer → studio → header section uses the template's hero image; store name, address, and contact appear in footer; primary/accent colors match store profile defaults.
5. Click any product card → Edit Product dialog opens as a centered modal with backdrop. All four cards visible (Visibility / Badge / Pricing Container / Product Name), all sliders working, live preview updates real-time.
6. Generated AI templates persist across browser refreshes.
7. `npm run build` succeeds. `npm run dev` boots without errors.

---

## ADDITIONAL: how to keep adding new themed flyers weekly

Now that the AI Template Generator works, your weekly content workflow becomes:

1. Each Monday, open the app → `/templates`
2. Brainstorm 3-5 themes for the week:
   - "Monsoon Mega Savings" / "Independence Day Sale" / "World Food Day" / "Diwali Lights"
3. Generate each one via the AI button
4. Quickly review the hero artwork — if a Pollinations image looks off, change the theme phrase slightly and regenerate
5. Done. New themed templates available to all clients in seconds.

For higher-quality artwork, you can also:
- Edit the Gemini prompt in `app/api/generate-template/route.ts` to bias toward Indian supermarket aesthetics
- Swap Pollinations for a paid generator later (Replicate, Midjourney API) if quality matters more than cost
- Manually upload hero images via Right Panel → Image Settings → Header Background after generation

---

## PROCESS RULES

- **Do not break existing features.** Library uploads, dialog modal, login redirect, brand renaming — all must keep working.
- **Four commits** with messages: `feat(store): store profile module with auto-fill`, `feat(templates): rich themed hero artwork`, `feat(ai): gemini template generator`, `fix(editor): edit product modal parity audit`.
- **Report each section** with one-line summary after commit.
- **If GEMINI_API_KEY is missing**, the AI generator should show a friendly error toast directing to `/store` with setup instructions — don't crash.

Ship today.
