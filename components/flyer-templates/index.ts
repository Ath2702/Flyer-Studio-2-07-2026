import { BeyondTheBasics } from "./BeyondTheBasics"
import { ComboPack } from "./ComboPack"
import { DoubleTheDelight } from "./DoubleTheDelight"
import { FestivalMegaSale } from "./FestivalMegaSale"
import { FishSoFresh } from "./FishSoFresh"
import { FreshToday } from "./FreshToday"
import { MobileMania } from "./MobileMania"
import { OneGrabManySmiles } from "./OneGrabManySmiles"
import { RefreshYourCart } from "./RefreshYourCart"
import { SingleHero } from "./SingleHero"
import { TemplateDriven } from "./TemplateDriven"
import { WeekendBigDeals } from "./WeekendBigDeals"
import { WeeklyEssentials } from "./WeeklyEssentials"
import { getTemplateBySlug, sampleTemplates } from "@/lib/sample-templates"
import type { TemplateCategory } from "@/lib/types"
import type { FlyerTemplateProps } from "./_shared/types"

export const templateRegistry: Record<
  string,
  {
    Component: (props: FlyerTemplateProps) => JSX.Element
    slots: number
    category: TemplateCategory
  }
> = {
  "weekend-big-deals": { Component: WeekendBigDeals, slots: 6, category: "weekend-offer" },
  "festival-mega-sale": { Component: FestivalMegaSale, slots: 4, category: "festival" },
  "monsoon-mega-savings": { Component: TemplateDriven, slots: 15, category: "trending" },
  "big-match-cricket": { Component: TemplateDriven, slots: 8, category: "limited-time" },
  "snack-up-chill-out": { Component: TemplateDriven, slots: 10, category: "weekend-offer" },
  "school-essentials": { Component: TemplateDriven, slots: 12, category: "new" },
  "fresh-today": { Component: FreshToday, slots: 8, category: "best-picks" },
  "weekly-essentials": { Component: WeeklyEssentials, slots: 12, category: "weekend-offer" },
  "single-hero": { Component: SingleHero, slots: 1, category: "limited-time" },
  "single-hero-deal": { Component: SingleHero, slots: 1, category: "limited-time" },
  "combo-pack": { Component: ComboPack, slots: 3, category: "combo-offer" },
  "one-grab-many-smiles": { Component: OneGrabManySmiles, slots: 10, category: "best-picks" },
  "refresh-your-cart": { Component: RefreshYourCart, slots: 8, category: "weekend-offer" },
  "beyond-the-basics": { Component: BeyondTheBasics, slots: 6, category: "trending" },
  "fish-so-fresh": { Component: FishSoFresh, slots: 4, category: "best-picks" },
  "mobile-mania": { Component: MobileMania, slots: 6, category: "limited-time" },
  "double-the-delight": { Component: DoubleTheDelight, slots: 4, category: "combo-offer" },
}

export function getTemplateDefinition(slug: string) {
  return getTemplateBySlug(slug) ?? sampleTemplates[0]
}

export type { FlyerTemplateProps }
