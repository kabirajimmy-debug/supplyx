import { PageHeader } from "@/components/dashboard/page-header"
import { ProductForm } from "@/components/products/product-form"

export default function NewProductPage() {
  return (
    <div className="flex flex-1 flex-col">
      <PageHeader
        title="New product"
        breadcrumbs={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Products", href: "/dashboard/products" },
          { label: "New" },
        ]}
      />
      <div className="mx-auto w-full max-w-3xl p-4 md:p-6">
        <ProductForm />
      </div>
    </div>
  )
}
