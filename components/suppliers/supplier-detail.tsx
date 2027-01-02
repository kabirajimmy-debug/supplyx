"use client"

import Link from "next/link"
import { Pencil } from "lucide-react"

import { useSupplier } from "@/hooks/use-suppliers"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/status-badge"
import { SUPPLIER_STATUS_CONFIG, SUPPLIER_DOCUMENT_STATUS_CONFIG } from "@/lib/status-config"
import { SupplierStatusActions } from "@/components/suppliers/supplier-status-actions"
import { SupplierSustainabilityCard } from "@/components/suppliers/supplier-sustainability-card"
import { SupplierNetworkCard } from "@/components/suppliers/supplier-network-card"
import { SupplierPortalCard } from "@/components/suppliers/supplier-portal-card"

function ScoreCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-ink">{value}</p>
    </div>
  )
}

export function SupplierDetail({ id }: { id: string }) {
  const { data: supplier } = useSupplier(id)
  const statusConfig = SUPPLIER_STATUS_CONFIG[supplier.status] ?? { label: supplier.status, tone: "faint" as const }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-ink">{supplier.name}</h2>
            <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
          </div>
          <p className="mt-1 text-sm text-ink-muted">
            {supplier.country}
            {supplier.website ? ` · ${supplier.website}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SupplierStatusActions supplierId={supplier.id} status={supplier.status} />
          <Button variant="outline" size="sm" render={<Link href={`/dashboard/suppliers/${id}/edit`} />} nativeButton={false}>
            <Pencil className="size-4" /> Edit
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <ScoreCard label="Quality score" value={supplier.qualityScore} />
        <ScoreCard label="Delivery score" value={supplier.deliveryScore} />
        <ScoreCard label="Risk score" value={supplier.riskScore} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Commercial terms</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-ink-muted">MOQ</p>
              <p className="font-medium text-ink">{supplier.moq ?? "—"}</p>
            </div>
            <div>
              <p className="text-ink-muted">Lead time</p>
              <p className="font-medium text-ink">{supplier.leadTimeDays ? `${supplier.leadTimeDays} days` : "—"}</p>
            </div>
            <div>
              <p className="text-ink-muted">Incoterms</p>
              <p className="font-medium text-ink">{supplier.incoterms ?? "—"}</p>
            </div>
            <div>
              <p className="text-ink-muted">Currency</p>
              <p className="font-medium text-ink">{supplier.currency ?? "—"}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Contacts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {supplier.contacts.length === 0 ? (
              <p className="text-sm text-ink-faint">No contacts on file.</p>
            ) : (
              supplier.contacts.map((contact) => (
                <div key={contact.id} className="flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-ink">
                      {contact.name}
                      {contact.isPrimary && <span className="ml-2 text-xs font-normal text-brand">Primary</span>}
                    </p>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Certifications</CardTitle>
          </CardHeader>
          <CardContent>
            {supplier.certifications.length === 0 ? (
              <p className="text-sm text-ink-faint">No certifications on file.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {supplier.certifications.map((cert) => (
                  <li key={cert.id} className="flex justify-between">
                    <span className="text-ink">{cert.name}</span>
                    <span className="text-ink-muted">{cert.issuingBody ?? ""}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Documents</CardTitle>
          </CardHeader>
          <CardContent>
            {supplier.documents.length === 0 ? (
              <p className="text-sm text-ink-faint">No documents uploaded yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {supplier.documents.map((doc) => {
                  const docStatus = SUPPLIER_DOCUMENT_STATUS_CONFIG[doc.status] ?? { label: doc.status, tone: "faint" as const }
                  return (
                    <li key={doc.id} className="flex items-center justify-between">
                      <span className="text-ink">{doc.fileName}</span>
                      <StatusBadge label={docStatus.label} tone={docStatus.tone} />
                    </li>
                  )
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <SupplierPortalCard supplierId={id} />

        <SupplierSustainabilityCard supplierId={id} />

        <SupplierNetworkCard supplierId={id} />

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Products supplied</CardTitle>
          </CardHeader>
          <CardContent>
            {supplier.products.length === 0 ? (
              <p className="text-sm text-ink-faint">No products linked to this supplier yet.</p>
            ) : (
              <ul className="divide-y divide-border text-sm">
                {supplier.products.map((product) => (
                  <li key={product.id} className="flex items-center justify-between py-2">
                    <Link href={`/dashboard/products/${product.id}`} className="text-ink hover:text-brand">
                      {product.name}
                    </Link>
                    <span className="text-ink-muted">{product.sku}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
