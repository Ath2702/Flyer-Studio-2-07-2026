"use client"

import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"

import { ImageMatchReview } from "@/components/inventory/ImageMatchReview"
import { ProductRow } from "@/components/inventory/ProductRow"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useInventoryProducts } from "@/lib/inventory-store"
import { sampleProducts } from "@/lib/sample-data"
import type { Product } from "@/lib/types"

export default function InventoryPage() {
  const [products, saveProducts] = useInventoryProducts(sampleProducts)
  const [reviewOpen, setReviewOpen] = useState(false)

  const needsReview = products.filter((product) => !product.image_url)

  function updateProduct(next: Product) {
    saveProducts(products.map((product) => (product.id === next.id ? next : product)))
  }

  function deleteProduct(productId: string) {
    saveProducts(products.filter((product) => product.id !== productId))
    toast.success("Product deleted")
  }

  function confirmImage(productId: string, imageUrl: string, sourceName: string) {
    saveProducts(
      products.map((product) =>
        product.id === productId
          ? {
              ...product,
              image_url: imageUrl,
              image_source: "bank",
              is_custom_image: false,
            }
          : product
      )
    )
    toast.success(`${sourceName} assigned`)
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-black">Inventory</h1>
          <p className="text-muted-foreground">Reusable supermarket products for faster flyer creation.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setReviewOpen((open) => !open)}>
            Needs Review <Badge className="ml-2">{needsReview.length}</Badge>
          </Button>
          <Button>
            <Link href="/inventory/import">Import CSV</Link>
          </Button>
        </div>
      </div>

      {reviewOpen ? (
        <Card className="mb-5">
          <CardContent className="p-4">
            <ImageMatchReview products={products} onConfirm={confirmImage} />
          </CardContent>
        </Card>
      ) : null}

      <Card className="overflow-hidden border-border bg-card shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="font-bold text-foreground">Product</TableHead>
                <TableHead className="font-bold text-foreground">SKU</TableHead>
                <TableHead className="font-bold text-foreground">Category</TableHead>
                <TableHead className="font-bold text-foreground">MRP</TableHead>
                <TableHead className="font-bold text-foreground">Sale</TableHead>
                <TableHead className="font-bold text-foreground">Image Source</TableHead>
                <TableHead className="font-bold text-foreground">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border">
              {products.map((product) => (
                <ProductRow
                  key={product.id}
                  product={product}
                  onChange={updateProduct}
                  onDelete={deleteProduct}
                  onSwapImage={(productId) => {
                    saveProducts(products.map((item) => (item.id === productId ? { ...item, image_url: null, image_source: null } : item)))
                    setReviewOpen(true)
                  }}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
