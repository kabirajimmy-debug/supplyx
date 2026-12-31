"use client"

import Link from "next/link"
import { Package } from "lucide-react"

import { useProducts } from "@/hooks/use-products"
import { DataTable } from "@/components/data-table"
import { productColumns } from "@/components/products/product-columns"
import { EmptyState } from "@/components/empty-state"
import { ExportButtons } from "@/components/export-buttons"
import { Button } from "@/components/ui/button"

export function ProductsTable() {
  const { data } = useProducts({ pageSize: 200 })

  if (data.products.length === 0) {
    return (
      <EmptyState
        icon={Package}
        title="No products yet"
        description="Add your first product to start building your item master."
        action={
          <Button render={<Link href="/dashboard/products/new" />} nativeButton={false}>
            Add product
          </Button>
        }
      />
    )
  }

  const exportRows = data.products.map((p) => ({
    SKU: p.sku,
    Name: p.name,
    Category: p.category?.name ?? "",
    Supplier: p.supplier?.name ?? "",
    Status: p.status,
    Price: p.sellingPrice ?? "",
  }))

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <ExportButtons
          title="Products"
          filename="products"
          rows={exportRows}
          columns={[
            { key: "SKU", label: "SKU" },
            { key: "Name", label: "Name" },
            { key: "Category", label: "Category" },
            { key: "Supplier", label: "Supplier" },
            { key: "Status", label: "Status" },
            { key: "Price", label: "Price" },
          ]}
        />
      </div>
      <DataTable columns={productColumns} data={data.products} searchPlaceholder="Search products..." />
    </div>
  )
}
