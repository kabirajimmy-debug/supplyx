import { NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { tenantDb } from "@/lib/tenant-db"

const DAY = 86_400_000
const PERIOD_DAYS = 30
const HISTORY_DAYS = 120
const WEEKS = 8
const OPEN = ["DRAFT", "RELEASED", "IN_PROGRESS"]
const FINISHED = ["COMPLETED", "CLOSED"]

export interface ManufacturingInsight {
  id: string
  severity: "critical" | "warning" | "info"
  title: string
  detail: string
  href?: string
}

export interface ScheduledOrder {
  id: string
  number: string
  product: string
  status: string
  priority: string
  qty: number
  start: string | null
  end: string | null
  customerDate: string | null
  /** Share of routing operations done, 0–1; null when the order has no operations. */
  progress: number | null
  late: boolean
  customerAtRisk: boolean
  currentStep: string | null
}

export interface WorkCenterLoad {
  id: string
  name: string
  equipment: number
  queued: number
  running: number
  queuedHours: number
  /** Standard ÷ actual minutes on operations finished in the period; null without timed operations. */
  efficiencyPercent: number | null
  downtimeHours: number
  bottleneck: boolean
}

const ratio = (num: number, den: number) => (den > 0 ? num / den : null)
const percent = (value: number | null) => (value == null ? null : Math.round(value * 1000) / 10)

/**
 * Manufacturing performance, computed live from production orders, their
 * routing operations and equipment downtime logs. Every figure is derived
 * from what operators actually recorded — when the inputs for a metric are
 * missing (no timed operations, no inspections) it is returned as null and
 * shown as "no data", never estimated.
 *
 * OEE follows the standard Availability × Performance × Quality definition,
 * over operations completed in the last 30 days:
 * - Availability = run time ÷ (run time + recorded downtime)
 * - Performance  = standard minutes ÷ actual minutes (capped at 100%)
 * - Quality      = good units ÷ total units on orders finished in the period
 */
export const GET = withApiErrors(async () => {
  const { orgId } = await requireApiSession()
  const db = tenantDb(orgId)
  const now = Date.now()
  const periodStart = new Date(now - PERIOD_DAYS * DAY)

  const [orders, workCenters, downtimeLogs] = await Promise.all([
    db.productionOrder.findMany({
      where: { status: { not: "CANCELLED" }, OR: [{ status: { in: ["DRAFT", "RELEASED", "IN_PROGRESS"] } }, { updatedAt: { gte: new Date(now - HISTORY_DAYS * DAY) } }] },
      orderBy: { plannedStartDate: "asc" },
      take: 1000,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        priority: true,
        qty: true,
        scrapQty: true,
        plannedStartDate: true,
        plannedCompletionDate: true,
        customerDeliveryDate: true,
        manufacturingDate: true,
        createdAt: true,
        updatedAt: true,
        product: { select: { name: true, sku: true } },
        operations: {
          orderBy: { stepOrder: "asc" },
          select: {
            id: true,
            status: true,
            workCenterId: true,
            description: true,
            standardMinutes: true,
            actualMinutes: true,
            setupMinutes: true,
            downtimeMinutes: true,
            startedAt: true,
            completedAt: true,
            qualityInspectionRequired: true,
            qualityStatus: true,
          },
        },
      },
    }),
    db.workCenter.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, _count: { select: { equipment: true } } } }),
    db.downtimeLog.findMany({
      where: { startedAt: { gte: periodStart } },
      select: { startedAt: true, endedAt: true, reason: true, equipment: { select: { name: true, workCenterId: true } } },
    }),
  ])

  const wcName = new Map(workCenters.map((w) => [w.id, w.name]))
  const num = (v: unknown) => Number(v ?? 0)

  /** When an order was actually finished: the recorded manufacturing date, else its last completed operation, else when it was last touched. */
  const finishedAt = (o: (typeof orders)[number]) => {
    const lastOp = Math.max(0, ...o.operations.map((op) => op.completedAt?.getTime() ?? 0))
    return o.manufacturingDate?.getTime() ?? (lastOp || o.updatedAt.getTime())
  }

  const open = orders.filter((o) => OPEN.includes(o.status))
  const finished = orders.filter((o) => FINISHED.includes(o.status))
  const finishedInPeriod = finished.filter((o) => finishedAt(o) >= periodStart.getTime())

  // Schedule adherence — finished orders that met their planned completion date (to the end of that day).
  const scheduled = finishedInPeriod.filter((o) => o.plannedCompletionDate)
  const onTime = scheduled.filter((o) => finishedAt(o) <= o.plannedCompletionDate!.getTime() + DAY)

  // OEE inputs from operations completed in the period.
  const doneOps = orders.flatMap((o) => o.operations).filter((op) => op.status === "DONE" && op.completedAt && op.completedAt >= periodStart)
  const timedOps = doneOps.filter((op) => op.actualMinutes && op.actualMinutes > 0)
  const runMinutes = timedOps.reduce((s, op) => s + op.actualMinutes!, 0)
  const downMinutes = doneOps.reduce((s, op) => s + (op.downtimeMinutes ?? 0), 0)
  const stdOps = timedOps.filter((op) => op.standardMinutes && op.standardMinutes > 0)
  const availability = ratio(runMinutes, runMinutes + downMinutes)
  const performanceRaw = ratio(stdOps.reduce((s, op) => s + op.standardMinutes!, 0), stdOps.reduce((s, op) => s + op.actualMinutes!, 0))
  const performance = performanceRaw == null ? null : Math.min(1, performanceRaw)
  const totalUnits = finishedInPeriod.reduce((s, o) => s + num(o.qty), 0)
  const scrapUnits = finishedInPeriod.reduce((s, o) => s + num(o.scrapQty), 0)
  const quality = ratio(totalUnits - scrapUnits, totalUnits)
  const oee = availability != null && performance != null && quality != null ? availability * performance * quality : null

  const inspected = doneOps.filter((op) => op.qualityStatus === "PASS" || op.qualityStatus === "FAIL")
  const allInspected = orders.flatMap((o) => o.operations).filter((op) => (op.qualityStatus === "PASS" || op.qualityStatus === "FAIL") && (op.completedAt ?? op.startedAt ?? periodStart) >= periodStart)
  const firstPassYield = ratio(allInspected.filter((op) => op.qualityStatus === "PASS").length, allInspected.length)

  const cycleDays = finishedInPeriod
    .map((o) => {
      const started = Math.min(...o.operations.map((op) => op.startedAt?.getTime() ?? Infinity))
      return Number.isFinite(started) ? (finishedAt(o) - started) / DAY : null
    })
    .filter((d): d is number => d != null && d >= 0)

  const isLate = (o: (typeof orders)[number]) => !!o.plannedCompletionDate && o.plannedCompletionDate.getTime() + DAY < now
  const atRisk = (o: (typeof orders)[number]) => !!o.customerDeliveryDate && ((o.plannedCompletionDate && o.plannedCompletionDate > o.customerDeliveryDate) || o.customerDeliveryDate.getTime() + DAY < now)
  const lateOrders = open.filter(isLate)
  const customerAtRisk = open.filter(atRisk)

  // Work-centre load: what is queued and running on open orders, plus efficiency and downtime in the period.
  const logHours = (l: (typeof downtimeLogs)[number]) => ((l.endedAt?.getTime() ?? now) - l.startedAt.getTime()) / 3_600_000
  const loads: WorkCenterLoad[] = workCenters.map((w) => {
    const openOps = open.filter((o) => o.status !== "DRAFT").flatMap((o) => o.operations).filter((op) => op.workCenterId === w.id)
    const queuedOps = openOps.filter((op) => op.status === "PENDING")
    const done = stdOps.filter((op) => op.workCenterId === w.id)
    const eff = ratio(done.reduce((s, op) => s + op.standardMinutes!, 0), done.reduce((s, op) => s + op.actualMinutes!, 0))
    const opDownHours = doneOps.filter((op) => op.workCenterId === w.id).reduce((s, op) => s + (op.downtimeMinutes ?? 0), 0) / 60
    const equipmentDownHours = downtimeLogs.filter((l) => l.equipment.workCenterId === w.id).reduce((s, l) => s + logHours(l), 0)
    return {
      id: w.id,
      name: w.name,
      equipment: w._count.equipment,
      queued: queuedOps.length,
      running: openOps.filter((op) => op.status === "IN_PROGRESS").length,
      queuedHours: Math.round((queuedOps.reduce((s, op) => s + (op.standardMinutes ?? 0), 0) / 60) * 10) / 10,
      efficiencyPercent: eff == null ? null : Math.round(eff * 100),
      // Equipment logs are the fuller record; operation-level downtime is used when no log covers the work centre.
      downtimeHours: Math.round(Math.max(opDownHours, equipmentDownHours) * 10) / 10,
      bottleneck: false,
    }
  })
  const busiest = [...loads].sort((a, b) => b.queuedHours - a.queuedHours)[0]
  const otherAvg = loads.length > 1 ? loads.filter((l) => l !== busiest).reduce((s, l) => s + l.queuedHours, 0) / (loads.length - 1) : 0
  if (busiest && busiest.queuedHours >= 8 && busiest.queuedHours >= otherAvg * 1.5) busiest.bottleneck = true

  // Weekly output (finished units and orders), oldest first, Monday-based UTC weeks.
  const weekStart = (t: number) => {
    const d = new Date(t)
    const day = (d.getUTCDay() + 6) % 7
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)
  }
  const thisWeek = weekStart(now)
  const throughput = Array.from({ length: WEEKS }, (_, i) => {
    const start = thisWeek - (WEEKS - 1 - i) * 7 * DAY
    const inWeek = finished.filter((o) => weekStart(finishedAt(o)) === start)
    return { week: new Date(start).toISOString().slice(0, 10), orders: inWeek.length, units: Math.round(inWeek.reduce((s, o) => s + num(o.qty) - num(o.scrapQty), 0)), scrap: Math.round(inWeek.reduce((s, o) => s + num(o.scrapQty), 0)) }
  })

  const downtimeByReason = new Map<string, number>()
  for (const l of downtimeLogs) {
    const reason = l.reason?.trim() || "Reason not recorded"
    downtimeByReason.set(reason, (downtimeByReason.get(reason) ?? 0) + logHours(l))
  }

  const schedule: ScheduledOrder[] = open
    .map((o) => {
      const total = o.operations.length
      const done = o.operations.filter((op) => op.status === "DONE").length
      const current = o.operations.find((op) => op.status !== "DONE")
      return {
        id: o.id,
        number: o.orderNumber ?? o.id.slice(-6).toUpperCase(),
        product: o.product.name,
        status: o.status,
        priority: o.priority,
        qty: num(o.qty),
        start: o.plannedStartDate?.toISOString() ?? null,
        end: o.plannedCompletionDate?.toISOString() ?? null,
        customerDate: o.customerDeliveryDate?.toISOString() ?? null,
        progress: total ? done / total : null,
        late: isLate(o),
        customerAtRisk: atRisk(o),
        currentStep: current ? `${wcName.get(current.workCenterId) ?? "Work centre"}${current.description ? ` — ${current.description}` : ""}` : null,
      }
    })
    .sort((a, b) => Number(b.late) - Number(a.late) || (a.end ?? "9").localeCompare(b.end ?? "9"))

  // The agent's watch list — plain rules over the records above.
  const insights: ManufacturingInsight[] = []
  const orderHref = (id: string) => `/dashboard/manufacturing/production-orders/${id}`
  const label = (o: (typeof orders)[number]) => o.orderNumber ?? o.id.slice(-6).toUpperCase()
  for (const o of [...lateOrders].sort((a, b) => a.plannedCompletionDate!.getTime() - b.plannedCompletionDate!.getTime()).slice(0, 3)) {
    const days = Math.max(1, Math.round((now - o.plannedCompletionDate!.getTime()) / DAY))
    insights.push({ id: `late-${o.id}`, severity: days >= 5 || o.priority === "URGENT" ? "critical" : "warning", title: `${label(o)} is ${days} day${days === 1 ? "" : "s"} past its planned completion`, detail: `${o.product.name} × ${num(o.qty)} — ${o.status.replace(/_/g, " ").toLowerCase()}. Re-plan the date or expedite the remaining operations.`, href: orderHref(o.id) })
  }
  const promiseRisk = customerAtRisk.filter((o) => !isLate(o))
  if (promiseRisk.length) {
    insights.push({ id: "customer-risk", severity: "warning", title: `${promiseRisk.length} order${promiseRisk.length === 1 ? " is" : "s are"} planned to finish after the customer delivery date`, detail: promiseRisk.slice(0, 3).map(label).join(", "), href: orderHref(promiseRisk[0].id) })
  }
  const failedQc = open.flatMap((o) => o.operations.filter((op) => op.qualityStatus === "FAIL" && op.status !== "DONE").map(() => o))
  if (failedQc.length) {
    insights.push({ id: "qc-fail", severity: "critical", title: `${failedQc.length} operation${failedQc.length === 1 ? "" : "s"} blocked by a failed quality check`, detail: `${[...new Set(failedQc.map(label))].slice(0, 3).join(", ")} — rework or disposition is needed before the order can continue.`, href: orderHref(failedQc[0].id) })
  }
  const overrun = open.flatMap((o) => o.operations.filter((op) => op.status === "IN_PROGRESS" && op.startedAt && op.standardMinutes && (now - op.startedAt.getTime()) / 60_000 > op.standardMinutes * 3 && (now - op.startedAt.getTime()) > 4 * 3_600_000).map((op) => ({ o, op })))
  if (overrun.length) {
    const { o, op } = overrun[0]
    insights.push({ id: "overrun", severity: "warning", title: `${overrun.length} operation${overrun.length === 1 ? " has" : "s have"} run more than 3× the standard time`, detail: `${label(o)} at ${wcName.get(op.workCenterId) ?? "a work centre"} — check whether it is stuck or simply not closed out.`, href: orderHref(o.id) })
  }
  const bottleneck = loads.find((l) => l.bottleneck)
  if (bottleneck) {
    insights.push({ id: "bottleneck", severity: "warning", title: `${bottleneck.name} is the bottleneck`, detail: `${bottleneck.queuedHours} standard hours queued across ${bottleneck.queued} operations — well above the other work centres. Add a shift, split the load or re-sequence.`, href: "/dashboard/manufacturing/work-centers" })
  }
  if (firstPassYield != null && allInspected.length >= 5 && firstPassYield < 0.95) {
    insights.push({ id: "fpy", severity: "warning", title: `First-pass yield is ${percent(firstPassYield)}%`, detail: `${allInspected.length - Math.round(firstPassYield * allInspected.length)} of ${allInspected.length} inspected operations failed in the last ${PERIOD_DAYS} days. World-class plants hold 99%+.` })
  }
  const unrouted = open.filter((o) => o.status !== "DRAFT" && o.operations.length === 0)
  if (unrouted.length) {
    insights.push({ id: "unrouted", severity: "info", title: `${unrouted.length} released order${unrouted.length === 1 ? " has" : "s have"} no routing operations`, detail: `${unrouted.slice(0, 3).map(label).join(", ")} — without operations there is no progress, time or OEE tracking.`, href: orderHref(unrouted[0].id) })
  }
  const unscheduled = open.filter((o) => !o.plannedCompletionDate)
  if (unscheduled.length) {
    insights.push({ id: "unscheduled", severity: "info", title: `${unscheduled.length} open order${unscheduled.length === 1 ? " has" : "s have"} no planned completion date`, detail: unscheduled.slice(0, 3).map(label).join(", "), href: orderHref(unscheduled[0].id) })
  }

  const statusOrder = ["DRAFT", "RELEASED", "IN_PROGRESS", "COMPLETED", "CLOSED"]
  return NextResponse.json({
    periodDays: PERIOD_DAYS,
    kpis: {
      openOrders: open.length,
      inProgress: open.filter((o) => o.status === "IN_PROGRESS").length,
      wipUnits: Math.round(open.filter((o) => o.status === "IN_PROGRESS").reduce((s, o) => s + num(o.qty), 0)),
      lateOrders: lateOrders.length,
      customerAtRisk: customerAtRisk.length,
      completedInPeriod: finishedInPeriod.length,
      unitsInPeriod: Math.round(totalUnits - scrapUnits),
      scheduleAdherencePercent: percent(ratio(onTime.length, scheduled.length)),
      firstPassYieldPercent: percent(firstPassYield),
      scrapRatePercent: percent(ratio(scrapUnits, totalUnits)),
      avgCycleDays: cycleDays.length ? Math.round((cycleDays.reduce((s, d) => s + d, 0) / cycleDays.length) * 10) / 10 : null,
    },
    oee: {
      oeePercent: percent(oee),
      availabilityPercent: percent(availability),
      performancePercent: percent(performance),
      qualityPercent: percent(quality),
      basis: { timedOperations: timedOps.length, inspectedOperations: inspected.length, finishedOrders: finishedInPeriod.length, runHours: Math.round(runMinutes / 6) / 10, downtimeHours: Math.round(downMinutes / 6) / 10 },
    },
    pipeline: statusOrder.map((status) => ({ status, count: orders.filter((o) => o.status === status).length })),
    schedule,
    workCenters: loads,
    throughput,
    downtime: [...downtimeByReason.entries()].map(([reason, hours]) => ({ reason, hours: Math.round(hours * 10) / 10 })).sort((a, b) => b.hours - a.hours).slice(0, 6),
    insights,
    serverTime: new Date(now).toISOString(),
  })
})
