"use client"

import { BasketEditor } from "@/components/baskets/BasketEditor"

export default function NewBasketPage() {
  return (
    <BasketEditor
      mode="new"
      title="New Basket"
      subtitle="Add up to 15 products you sell often."
    />
  )
}
