import { NextRequest, NextResponse } from "next/server"

import { GET as runBackup } from "@/app/api/cron/backup/route"
import { GET as generatePmWorkOrders } from "@/app/api/cron/generate-pm-work-orders/route"
import { GET as sendProactiveAlerts } from "@/app/api/cron/ai-proactive-alerts/route"
import { GET as refreshExchangeRates } from "@/app/api/cron/exchange-rates/route"
import { GET as processContracts } from "@/app/api/cron/contracts/route"

export const dynamic = "force-dynamic"
export const maxDuration = 300

/**
 * The single scheduled job (see vercel.json — the hosting plan allows one
 * daily cron). Runs every nightly task in turn; one failing never stops the
 * others. Each task is still its own route, so any of them can be run on its
 * own by calling it with the same CRON_SECRET header.
 *
 *   1. backup                  encrypted database backup to object storage
 *   2. generate-pm-work-orders preventive-maintenance work orders that are due
 *   3. ai-proactive-alerts     notify users about critical / high risks
 *   4. exchange-rates          European Central Bank reference rates
 *   5. contracts               expiry warnings, auto-renewals, expiries
 */
const TASKS = [
  { name: "backup", run: runBackup },
  { name: "generate-pm-work-orders", run: generatePmWorkOrders },
  { name: "ai-proactive-alerts", run: sendProactiveAlerts },
  { name: "exchange-rates", run: refreshExchangeRates },
  { name: "contracts", run: processContracts },
] as const

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const results: Record<string, { ok: boolean; status: number; ms: number; body: unknown }> = {}
  for (const task of TASKS) {
    const started = Date.now()
    try {
      // Each task checks the same CRON_SECRET header, so the original request is passed straight through.
      const response = await task.run(request)
      results[task.name] = { ok: response.ok, status: response.status, ms: Date.now() - started, body: await response.json().catch(() => null) }
    } catch (error) {
      console.error(`[cron/daily] ${task.name} failed:`, error)
      results[task.name] = { ok: false, status: 500, ms: Date.now() - started, body: { error: error instanceof Error ? error.message : String(error) } }
    }
  }

  const allOk = Object.values(results).every((r) => r.ok)
  // A non-2xx status makes a failed night visible in the hosting platform's cron log.
  return NextResponse.json({ ok: allOk, ranAt: new Date().toISOString(), results }, { status: allOk ? 200 : 500 })
}
