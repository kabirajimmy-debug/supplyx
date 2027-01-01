import { NextRequest, NextResponse } from "next/server"
import { processContractLifecycle } from "@/lib/contracts"

export const dynamic = "force-dynamic"

/** Contract expiry warnings, auto-renewals and expiries (runs from /api/cron/daily). */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const result = await processContractLifecycle()
  return NextResponse.json({ ok: true, ...result })
}
