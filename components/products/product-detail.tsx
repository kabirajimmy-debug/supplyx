"use client"

import Link from "next/link"
import { Pencil } from "lucide-react"

import { useProduct } from "@/hooks/use-products"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { PRODUCT_STATUS_CONFIG } from "@/lib/status-config"
import { ProductSourcesCard } from "@/components/products/product-sources-card"

export function ProductDetail({ id }: { id: string }) {
  const { data: product } = useProduct(id)
  const statusConfig = PRODUCT_STATUS_CONFIG[product.status] ?? { label: product.status, tone: "faint" as const }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{product.name}</h2>
            <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">SKU {product.sku}</p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/dashboard/products/${id}/edit`} />} nativeButton={false}>
          <Pencil className="size-4" /> Edit
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Details</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-ink-muted">Category</p>
              <p className="font-medium text-ink">{product.category?.name ?? "—"}</p>
            </div>
            <div>
              <p className="text-ink-muted">Supplier</p>
              <p className="font-medium text-ink">{product.supplier?.name ?? "—"}</p>
            </div>
            <div>
              <p className="text-ink-muted">UOM</p>
              <p className="font-medium text-ink">{product.uom}</p>
            </div>
            <div>
              <p className="text-ink-muted">HS code</p>
              <p className="font-medium text-ink">{product.hsCode ?? "—"}</p>
            </div>
            <div>
              <p className="text-ink-muted">Country of origin</p>
              <p className="font-medium text-ink">{product.countryOfOrigin ?? "—"}</p>
            </div>
            <div>
              <p className="text-ink-muted">Barcode</p>
              <p className="font-medium text-ink">{product.barcode ?? "—"}</p>
            </div>
            <div>
              <p className="text-ink-muted">Batch tracked</p>
              <p className="font-medium text-ink">{product.batchTracked ? "Yes" : "No"}</p>
            </div>
            <div>
              <p className="text-ink-muted">Serial tracked</p>
              <p className="font-medium text-ink">{product.serialTracked ? "Yes" : "No"}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pricing</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-ink-muted">Standard cost</p>
              <p className="text-2xl font-bold tabular-nums text-ink">
                {product.cost ? Number(product.cost).toFixed(2) : "—"}
              </p>
            </div>
            <div>
              <p className="text-ink-muted">Average cost</p>
              <p className="text-2xl font-bold tabular-nums text-ink">{product.avgCost ? Number(product.avgCost).toFixed(2) : "—"}</p>
              <p className="text-xs text-ink-faint">From receipts and landed costs</p>
            </div>
            <div>
              <p className="text-ink-muted">Selling price</p>
              <p className="text-2xl font-bold tabular-nums text-ink">
                {product.sellingPrice ? Number(product.sellingPrice).toFixed(2) : "—"}
              </p>
            </div>
            {product.description && (
              <div className="col-span-2">
                <p className="text-ink-muted">Description</p>
                <p className="text-ink">{product.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <ProductSourcesCard productId={id} />
      </div>
    </div>
  )
}
