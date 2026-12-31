"use client"

import { useProduct } from "@/hooks/use-products"
import { ProductForm } from "@/components/products/product-form"

export function ProductEditForm({ id }: { id: string }) {
  const { data: product } = useProduct(id)
  return <ProductForm product={product} />
}
