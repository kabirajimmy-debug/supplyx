import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"
import { computeDocumentStatus } from "@/lib/document-status"

const COMMITTED_PO_STATUSES = ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"]
const PENDING_VERIFICATION_STATUSES = ["APPLICATION", "VERIFICATION", "DOCUMENT_REVIEW", "APPROVAL"]
const RISK_ALERT_THRESHOLD = 60
const QUALITY_ALERT_THRESHOLD = 50

export interface SupplierAlert {
  id: string
  severity: "critical" | "warning" | "opportunity"
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

/**
 * Suppliers module overview — status mix, score averages, top spend and
 * compliance alerts, all computed live from Supplier + its nested
 * purchaseOrders/certifications, the same relations the supplier detail page
 * and the supplier-performance report already use.
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const suppliers = await db.supplier.findMany({
    include: {
      purchaseOrders: { select: { status: true, lines: true } },
      certifications: { select: { id: true, name: true, expiryDate: true } },
    },
  })

  const active = suppliers.filter((s) => s.status === "ACTIVE")
  const pendingVerification = suppliers.filter((s) => PENDING_VERIFICATION_STATUSES.includes(s.status))

  const avg = (values: number[]) => (values.length > 0 ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null)
  const avgQualityScore = avg(active.map((s) => s.qualityScore))
  const avgDeliveryScore = avg(active.map((s) => s.deliveryScore))
  const avgRiskScore = avg(active.map((s) => s.riskScore))

  const statusCounts = new Map<string, number>()
  for (const s of suppliers) statusCounts.set(s.status, (statusCounts.get(s.status) ?? 0) + 1)

  const bySpend = suppliers
    .map((s) => {
      const committed = s.purchaseOrders.filter((po) => COMMITTED_PO_STATUSES.includes(po.status))
      const totalSpend = committed.reduce((sum, po) => sum + po.lines.reduce((s2, l) => s2 + Number(l.qty) * Number(l.unitPrice), 0), 0)
      return { id: s.id, name: s.name, totalSpend }
    })
    .filter((s) => s.totalSpend > 0)
    .sort((a, b) => b.totalSpend - a.totalSpend)
    .slice(0, 5)

  const alerts: SupplierAlert[] = []

  for (const s of active.filter((s) => s.riskScore >= RISK_ALERT_THRESHOLD).slice(0, 5)) {
    alerts.push({
      id: `risk-${s.id}`,
      severity: "critical",
      title: "Supplier above risk threshold",
      subtitle: `${s.name} — risk score ${s.riskScore}`,
      actionLabel: "View supplier",
      actionHref: `/dashboard/suppliers/${s.id}`,
    })
  }

  for (const s of active.filter((s) => s.qualityScore < QUALITY_ALERT_THRESHOLD).slice(0, 5)) {
    alerts.push({
      id: `quality-${s.id}`,
      severity: "warning",
      title: "Supplier below quality threshold",
      subtitle: `${s.name} — quality score ${s.qualityScore}`,
      actionLabel: "View supplier",
      actionHref: `/dashboard/suppliers/${s.id}`,
    })
  }

  for (const s of suppliers) {
    for (const cert of s.certifications) {
      const status = computeDocumentStatus(cert.expiryDate)
      if (status !== "expiring_soon" && status !== "expired") continue
      alerts.push({
        id: `cert-${cert.id}`,
        severity: status === "expired" ? "critical" : "warning",
        title: status === "expired" ? "Certification expired" : "Certification expiring soon",
        subtitle: `${s.name} — ${cert.name}`,
        actionLabel: "View supplier",
        actionHref: `/dashboard/suppliers/${s.id}`,
      })
    }
  }

  return NextResponse.json({
    activeSuppliers: active.length,
    pendingVerification: pendingVerification.length,
    avgQualityScore,
    avgDeliveryScore,
    avgRiskScore,
    byStatus: [...statusCounts.entries()].map(([status, count]) => ({ status, count })),
    topBySpend: bySpend,
    alerts: alerts.slice(0, 15),
  })
})
