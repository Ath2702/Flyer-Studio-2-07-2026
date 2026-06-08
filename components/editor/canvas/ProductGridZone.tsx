"use client"

import { useMemo, useState } from "react"
import { Rnd } from "react-rnd"

import { ProductCard } from "@/components/editor/canvas/ProductCard"
import { SelectionOutline } from "@/components/editor/canvas/SelectionOutline"
import { EditProductDialog } from "@/components/product-editor/EditProductDialog"
import { makeDefaultProductState } from "@/lib/flyer"
import { mergeProductWithState } from "@/lib/resolve-product-image"
import { sampleProducts } from "@/lib/sample-data"
import { useEditorStore } from "@/lib/editor-store"
import { localizeUnit, pickLang, useLang } from "@/lib/i18n"
import type { Product, ProductState } from "@/lib/types"

const SNAP = 8
const GRID_WIDTH = 746
const DEFAULT_CARD_HEIGHT = 136

function snap(value: number) {
  return Math.round(value / SNAP) * SNAP
}

function findProduct(products: Product[], id: string) {
  return products.find((product) => product.id === id) ?? sampleProducts.find((product) => product.id === id)
}

function findState(productStates: ProductState[], productId: string) {
  return productStates.find((state) => state.productId === productId)
}

function defaultLayout(index: number, columns: number, gap: number) {
  const width = snap((GRID_WIDTH - gap * (columns - 1)) / columns)
  const height = DEFAULT_CARD_HEIGHT
  const row = Math.floor(index / columns)
  const column = index % columns

  return {
    x: snap(column * (width + gap)),
    y: snap(row * (height + gap)),
    w: width,
    h: height,
  }
}

export function ProductGridZone() {
  const [hovered, setHovered] = useState(false)
  const [hoveredProduct, setHoveredProduct] = useState<string | null>(null)
  const [editingProductState, setEditingProductState] = useState<ProductState | undefined>()
  const zones = useEditorStore((state) => state.zones)
  const products = useEditorStore((state) => (state.products.length ? state.products : sampleProducts))
  const productStates = useEditorStore((state) => state.productStates)
  const selectedElement = useEditorStore((state) => state.selectedElement)
  const isGridEditing = useEditorStore((state) => state.isGridEditing)
  const setProducts = useEditorStore((state) => state.setProducts)
  const setProductStates = useEditorStore((state) => state.setProductStates)
  const selectElement = useEditorStore((state) => state.selectElement)
  const updateProductState = useEditorStore((state) => state.updateProductState)
  const updateZones = useEditorStore((state) => state.updateZones)
  const grid = zones?.productGrid
  const lang = useLang()

  const orderedProducts = useMemo(() => {
    if (!grid) return []
    const ids = grid.productIds.length ? grid.productIds : sampleProducts.slice(0, grid.productCount).map((product) => product.id)
    return ids
      .flatMap((id, index) => {
        const baseProduct = findProduct(products, id)
        if (!baseProduct) return []
        const state = findState(productStates, id)
        if (state?.hidden) return []
        return [{
          index,
          state,
          product: mergeProductWithState(baseProduct, state),
        }]
      })
  }, [grid, productStates, products])

  if (!grid) return null

  const productGrid = grid
  const columns = grid.columns === "auto" ? (orderedProducts.length >= 5 ? 5 : Math.max(2, orderedProducts.length)) : grid.columns

  function move(productId: string, direction: -1 | 1) {
    updateZones((oldZones) => {
      const productIds = [...oldZones.productGrid.productIds]
      const index = productIds.indexOf(productId)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= productIds.length) return oldZones
      ;[productIds[index], productIds[nextIndex]] = [productIds[nextIndex], productIds[index]]
      return { ...oldZones, productGrid: { ...oldZones.productGrid, productIds } }
    })
  }

  function remove(productId: string) {
    updateZones((oldZones) => {
      const productIds = oldZones.productGrid.productIds.filter((id) => id !== productId)
      return { ...oldZones, productGrid: { ...oldZones.productGrid, productIds, productCount: productIds.length } }
    })
  }

  function hide(productId: string) {
    updateProductState(productId, (state) => ({ ...state, hidden: true }))
  }

  function duplicate(product: Product, sourceState?: ProductState) {
    const copyId = `${product.id}-copy-${Date.now()}`
    const copy: Product = { ...product, id: copyId, name: `${product.name} Copy` }
    const copyState = {
      ...makeDefaultProductState(copyId, productStates.length),
      override: {
        ...sourceState?.override,
        name: copy.name,
        sale_price: copy.sale_price,
        regular_price: copy.regular_price ?? undefined,
        image_url: product.image_url ?? undefined,
      },
    }

    setProducts([...products, copy])
    setProductStates([...productStates, copyState])
    updateZones((oldZones) => ({
      ...oldZones,
      productGrid: {
        ...oldZones.productGrid,
        productIds: [...oldZones.productGrid.productIds, copyId],
        productCount: oldZones.productGrid.productCount + 1,
      },
    }))
  }

  function editableState(product: Product, state: ProductState | undefined, index: number): ProductState {
    const baseState = state ?? makeDefaultProductState(product.id, index)

    return {
      ...baseState,
      override: {
        ...baseState.override,
        name: baseState.override.name ?? product.name,
        sale_price: baseState.override.sale_price ?? product.sale_price,
        regular_price: baseState.override.regular_price ?? product.regular_price ?? undefined,
        unit: baseState.override.unit ?? product.unit ?? undefined,
        image_url: baseState.override.image_url ?? product.image_url ?? undefined,
      },
    }
  }

  function renderProductCard(product: Product, state: ProductState | undefined, index: number) {
    const selected = selectedElement.type === "product" && selectedElement.productId === product.id
    const productName = pickLang(product.name, product.name_mr, lang) ?? product.name
    const productUnit = localizeUnit(pickLang(product.unit ?? undefined, product.unit_mr, lang), lang)

    return (
      <>
        <ProductCard
          id={product.id}
          image_url={product.image_url ?? null}
          name={productName}
          sale_price={product.sale_price}
          regular_price={product.regular_price}
          unit={productUnit}
          language={lang}
          badgeStyle={productGrid.priceBadgeStyle}
          badgeColor={productGrid.priceBadgeColor}
          cardBackground={productGrid.cardBackground}
          cardRadius={productGrid.cardRadius}
          imageScale={productGrid.imageScale}
          showMRP={productGrid.showMRP}
          showDiscount={productGrid.showDiscount}
          showName={productGrid.showProductName}
          testId={`product-card-${index}`}
          priceBadgeSize={productGrid.priceBadgeSize}
          isSelected={selected}
          isHovered={hoveredProduct === product.id || selected}
          onSelect={() => selectElement({ type: "product", productId: product.id })}
          onEdit={() => {
            selectElement({ type: "product", productId: product.id })
            setEditingProductState(editableState(product, state, index))
          }}
          onReplaceImage={() => selectElement({ type: "image", elementId: product.id })}
          onDuplicate={() => duplicate(product, state)}
          onDelete={() => remove(product.id)}
          onMoveLeft={() => move(product.id, -1)}
          onMoveRight={() => move(product.id, 1)}
          onHide={() => hide(product.id)}
        />
        {selected ? <SelectionOutline label={`Product: ${productName}`} active className="rounded-xl" /> : null}
      </>
    )
  }

  return (
    <>
      <section
        data-testid="zone-grid"
        className="relative h-full min-h-0 p-5"
        style={{ background: grid.productAreaBackground }}
        onClick={(event) => {
          event.stopPropagation()
          selectElement({ type: "grid" })
        }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {isGridEditing ? (
          <div className="relative h-full min-h-0 overflow-hidden">
            {orderedProducts.map(({ index, product, state }) => {
              const layout = state?.layout ?? defaultLayout(index, columns, grid.cardSpacing)
              const selected = selectedElement.type === "product" && selectedElement.productId === product.id

              return (
                <Rnd
                  key={product.id}
                  bounds="parent"
                  dragGrid={[SNAP, SNAP]}
                  resizeGrid={[SNAP, SNAP]}
                  size={{ width: layout.w, height: layout.h }}
                  position={{ x: layout.x, y: layout.y }}
                  enableResizing={selected}
                  className="absolute"
                  onMouseEnter={() => setHoveredProduct(product.id)}
                  onMouseLeave={() => setHoveredProduct(null)}
                  onDragStop={(_, data) =>
                    updateProductState(product.id, (current) => ({
                      ...current,
                      layout: { x: snap(data.x), y: snap(data.y), w: layout.w, h: layout.h },
                    }))
                  }
                  onResizeStop={(_, __, ref, ___, position) =>
                    updateProductState(product.id, (current) => ({
                      ...current,
                      layout: {
                        x: snap(position.x),
                        y: snap(position.y),
                        w: snap(ref.offsetWidth),
                        h: snap(ref.offsetHeight),
                      },
                    }))
                  }
                >
                  <div className="relative h-full">{renderProductCard(product, state, index)}</div>
                </Rnd>
              )
            })}
          </div>
        ) : (
          <div className="grid h-full min-h-0" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: "1fr", gap: grid.cardSpacing }}>
            {orderedProducts.map(({ index, product, state }) => (
              <div key={product.id} className="relative" onMouseEnter={() => setHoveredProduct(product.id)} onMouseLeave={() => setHoveredProduct(null)}>
                {renderProductCard(product, state, index)}
              </div>
            ))}
          </div>
        )}
        <SelectionOutline label="Product Grid" active={selectedElement.type === "grid"} hovered={hovered && selectedElement.type !== "product"} />
      </section>
      <EditProductDialog
        state={editingProductState}
        open={Boolean(editingProductState)}
        onOpenChange={(open) => !open && setEditingProductState(undefined)}
        onSave={(nextState) => {
          updateProductState(nextState.productId, () => nextState)
          setEditingProductState(undefined)
        }}
      />
    </>
  )
}
