import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

const OPEN_PO_STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "PARTIALLY_RECEIVED"]
const COMMITTED_PO_STATUSES = ["APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED"]
const OPEN_RFQ_STATUSES = ["OPEN", "QUOTES_RECEIVED"]
const ACTIVE_REQUISITION_STATUSES = ["DRAFT", "PENDING_APPROVAL", "APPROVED"]
const STUCK_REQUISITION_AGE_DAYS = 7 // approved but not yet converted to an RFQ/PO this long

export interface ProcurementAlert {
  id: string
  severity: "critical" | "warning" | "opportunity"
  title: string
  subtitle: string
  actionLabel: string
  actionHref: string
}

/**
 * Procurement module's own overview — every figure computed live from the
 * same tables the Requisitions/RFQs/Purchase Orders/Spend Analysis pages
 * already use, so these numbers always agree with those pages.
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)

  const now = Date.now()
  const dayMs = 24 * 60 * 60 * 1000

  const [purchaseOrders, openRFQs, pastDueRFQs, requisitions, stuckRequisitions] = await Promise.all([
    db.purchaseOrder.findMany({ include: { lines: true, goodsReceipts: { select: { receivedAt: true } } } }),
    db.rFQ.count({ where: { status: { in: OPEN_RFQ_STATUSES as never[] } } }),
    db.rFQ.findMany({
      where: { status: { in: OPEN_RFQ_STATUSES as never[] }, dueDate: { lt: new Date() } },
      select: { id: true, title: true, dueDate: true },
      orderBy: { dueDate: "asc" },
      take: 5,
    }),
    db.requisition.findMany({ where: { status: { in: ACTIVE_REQUISITION_STATUSES as never[] } }, select: { id: true } }),
    db.requisition.findMany({
      where: { status: "APPROVED", updatedAt: { lt: new Date(now - STUCK_REQUISITION_AGE_DAYS * dayMs) } },
      select: { id: true, department: true, updatedAt: true },
      take: 5,
    }),
  ])

  const openPOs = purchaseOrders.filter((po) => OPEN_PO_STATUSES.includes(po.status))
  const pendingApprovalPOs = purchaseOrders.filter((po) => po.status === "PENDING_APPROVAL")
  const totalSpend = purchaseOrders
    .filter((po) => COMMITTED_PO_STATUSES.includes(po.status))
    .reduce((sum, po) => sum + po.lines.reduce((s, l) => s + Number(l.qty) * Number(l.unitPrice), 0), 0)

  const leadTimes = purchaseOrders
    .filter((po) => po.goodsReceipts.length > 0)
    .map((po) => {
      const firstReceipt = po.goodsReceipts.reduce((earliest, r) => (r.receivedAt < earliest ? r.receivedAt : earliest), po.goodsReceipts[0].receivedAt)
      return (firstReceipt.getTime() - po.createdAt.getTime()) / dayMs
    })
  const avgLeadTimeDays = leadTimes.length > 0 ? Math.round((leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length) * 10) / 10 : null

  const alerts: ProcurementAlert[] = []

  for (const po of pendingApprovalPOs.slice(0, 5)) {
    alerts.push({
      id: `po-approval-${po.id}`,
      severity: "warning",
      title: "Purchase order awaiting approval",
      subtitle: `PO ${po.poNumber}`,
      actionLabel: "Review",
      actionHref: `/dashboard/procurement/purchase-orders/${po.id}`,
    })
  }

  for (const rfq of pastDueRFQs) {
    const daysLate = Math.round((now - new Date(rfq.dueDate!).getTime()) / dayMs)
    alerts.push({
      id: `rfq-overdue-${rfq.id}`,
      severity: "critical",
      title: "RFQ past its due date",
      subtitle: `${rfq.title} — ${daysLate} day(s) overdue`,
      actionLabel: "View RFQ",
      actionHref: `/dashboard/procurement/rfqs/${rfq.id}`,
    })
  }

  for (const req of stuckRequisitions) {
    const daysStuck = Math.round((now - req.updatedAt.getTime()) / dayMs)
    alerts.push({
      id: `req-stuck-${req.id}`,
      severity: "opportunity",
      title: "Approved requisition not yet converted",
      subtitle: `${req.department ?? "Unassigned"} — approved ${daysStuck} day(s) ago`,
      actionLabel: "Convert to RFQ",
      actionHref: `/dashboard/procurement/requisitions/${req.id}`,
    })
  }

  return NextResponse.json({
    totalSpend,
    openPOs: openPOs.length,
    pendingApprovals: pendingApprovalPOs.length,
    openRFQs,
    activeRequisitions: requisitions.length,
    avgLeadTimeDays,
    alerts,
  })
})
