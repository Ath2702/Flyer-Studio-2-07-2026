"use client"

import type { ReactNode } from "react"
import { useState } from "react"
import { ChevronDown, SlidersHorizontal, X } from "lucide-react"
import { motion } from "motion/react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type FilterOption = {
  value: string
  label: string
}

type ActiveFilter = {
  key: string
  label: string
  onRemove: () => void
}

const chipBase =
  "h-10 shrink-0 rounded-full border-2 border-border/60 px-5 text-sm font-semibold text-foreground/80 shadow-sm transition-all duration-300 hover:border-primary/50 hover:bg-background hover:text-foreground hover:shadow-md hover:-translate-y-0.5"
const chipActive = "border-primary bg-primary text-primary-foreground hover:border-primary hover:bg-primary/90 hover:text-primary-foreground shadow-md -translate-y-0.5 scale-[1.02]"
const menuPanel = "absolute right-0 top-12 z-40 w-56 rounded-xl border-2 border-border/50 bg-background/95 backdrop-blur-md p-1.5 shadow-xl text-foreground transition-all duration-300 animate-in fade-in zoom-in-95"
const menuItem =
  "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium text-foreground/80 transition-all duration-200 hover:bg-accent/50 hover:text-accent-foreground"
const menuItemActive = "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground"

function FilterButton({
  active,
  children,
  onClick,
}: {
  active?: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative h-10 shrink-0 rounded-full border-2 px-5 text-sm font-semibold transition-colors duration-200 ease-out z-10",
        active
          ? "border-primary text-primary-foreground"
          : "border-border/60 text-foreground/80 hover:border-primary/50 hover:text-foreground"
      )}
    >
      {active && (
        <motion.span
          layoutId="template-filter-pill"
          className="absolute inset-0 rounded-full bg-primary shadow-md -z-10"
          transition={{ type: "spring", stiffness: 380, damping: 36 }}
        />
      )}
      <span className="relative z-10">{children}</span>
    </button>
  )
}

export function CompactTemplateFilters({
  visibleCampaigns,
  moreCampaigns,
  productCategories,
  quickFilters,
  campaignType,
  productCategory,
  quickFilter,
  languageFilter,
  onCampaignChange,
  onProductCategoryChange,
  onQuickFilterChange,
  onLanguageChange,
}: {
  visibleCampaigns: readonly FilterOption[]
  moreCampaigns: readonly FilterOption[]
  productCategories: readonly FilterOption[]
  quickFilters: readonly FilterOption[]
  campaignType: string | null
  productCategory: string | null
  quickFilter: string | null
  languageFilter: string
  onCampaignChange: (value: string | null) => void
  onProductCategoryChange: (value: string | null) => void
  onQuickFilterChange: (value: string | null) => void
  onLanguageChange: (value: string) => void
}) {
  const selectedProduct = productCategories.find((option) => option.value === productCategory)
  const selectedQuick = quickFilters.find((option) => option.value === quickFilter)
  const selectedCampaign = [...visibleCampaigns, ...moreCampaigns].find((option) => option.value === campaignType)
  const [productOpen, setProductOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const activeFilters: ActiveFilter[] = [
    selectedCampaign ? { key: "campaign", label: selectedCampaign.label, onRemove: () => onCampaignChange(null) } : null,
    selectedProduct ? { key: "product", label: selectedProduct.label, onRemove: () => onProductCategoryChange(null) } : null,
    selectedQuick ? { key: "quick", label: selectedQuick.label, onRemove: () => onQuickFilterChange(null) } : null,
  ].filter((filter): filter is ActiveFilter => Boolean(filter))

  function clearAll() {
    onCampaignChange(null)
    onProductCategoryChange(null)
    onQuickFilterChange(null)
  }

  function selectProduct(value: string | null) {
    onProductCategoryChange(value)
    setProductOpen(false)
  }

  function selectMoreFilter(type: "campaign" | "quick", value: string) {
    if (type === "campaign") onCampaignChange(campaignType === value ? null : value)
    if (type === "quick") onQuickFilterChange(quickFilter === value ? null : value)
    setMoreOpen(false)
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <FilterButton active={campaignType === null} onClick={() => onCampaignChange(null)}>
            All
          </FilterButton>
          {visibleCampaigns.map((option) => (
            <FilterButton key={option.value} active={campaignType === option.value} onClick={() => onCampaignChange(option.value)}>
              {option.label}
            </FilterButton>
          ))}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={productOpen}
              onClick={() => {
                setProductOpen((open) => !open)
                setMoreOpen(false)
              }}
              className={cn(chipBase, "inline-flex items-center justify-center gap-1.5", productCategory && chipActive)}
            >
              {selectedProduct?.label ?? "Product Category"}
              <ChevronDown className="size-3.5" aria-hidden />
            </button>
            {productOpen ? (
              <div role="menu" className={menuPanel}>
                <button type="button" role="menuitem" onClick={() => selectProduct(null)} className={cn(menuItem, !productCategory && menuItemActive)}>
                  All Products
                </button>
                <div className="my-1 h-px bg-border" />
                {productCategories.map((option) => (
                  <button key={option.value} type="button" role="menuitem" onClick={() => selectProduct(option.value)} className={cn(menuItem, productCategory === option.value && menuItemActive)}>
                    {option.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              onClick={() => {
                setMoreOpen((open) => !open)
                setProductOpen(false)
              }}
              className={cn(chipBase, "inline-flex items-center justify-center gap-1.5", (quickFilter || moreCampaigns.some((option) => option.value === campaignType)) && chipActive)}
            >
              <SlidersHorizontal className="size-3.5" aria-hidden />
              More Filters
              <ChevronDown className="size-3.5" aria-hidden />
            </button>
            {moreOpen ? (
              <div role="menu" className={menuPanel}>
                <div className="px-3 py-1 text-xs font-bold text-muted-foreground">Offer Types</div>
                {moreCampaigns.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={campaignType === option.value}
                    onClick={() => selectMoreFilter("campaign", option.value)}
                    className={cn(menuItem, campaignType === option.value && menuItemActive)}
                  >
                    {option.label}
                    <span aria-hidden>{campaignType === option.value ? "✓" : ""}</span>
                  </button>
                ))}
                <div className="my-1 h-px bg-border" />
                <div className="px-3 py-1 text-xs font-bold text-muted-foreground">Quick Filters</div>
                {quickFilters.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={quickFilter === option.value}
                    onClick={() => selectMoreFilter("quick", option.value)}
                    className={cn(menuItem, quickFilter === option.value && menuItemActive)}
                  >
                    {option.label}
                    <span aria-hidden>{quickFilter === option.value ? "✓" : ""}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <label className="sr-only" htmlFor="template-language">
            Browse templates in
          </label>
          <select
            id="template-language"
            className="h-10 rounded-full border-2 border-border/60 bg-background px-5 text-sm font-semibold text-foreground/80 outline-none transition-all duration-300 hover:border-primary/50 focus:border-primary hover:shadow-md hover:-translate-y-0.5"
            value={languageFilter}
            onChange={(event) => onLanguageChange(event.target.value)}
          >
            <option value="en">English</option>
            <option value="mr">Marathi</option>
            <option value="all">All</option>
          </select>
        </div>
      </div>

      {activeFilters.length ? (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">Active:</span>
          {activeFilters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              onClick={filter.onRemove}
              aria-label={`Remove ${filter.label} filter`}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-primary/20 bg-primary/10 px-3 font-semibold text-foreground transition-colors duration-300 hover:border-primary hover:text-primary"
            >
              {filter.label}
              <X className="size-3" aria-hidden />
            </button>
          ))}
          {activeFilters.length > 1 ? (
            <button type="button" onClick={clearAll} className="h-7 px-2 font-semibold text-primary hover:underline transition-colors duration-300">
              Clear all
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
