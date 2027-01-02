import type { Metadata } from "next"
import { SupplierPortal } from "@/components/supplier-portal/supplier-portal"

export const metadata: Metadata = { title: "Supplier portal", robots: { index: false, follow: false } }

export default async function SupplierPortalPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  return <SupplierPortal token={token} />
}
