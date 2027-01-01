import { NextRequest, NextResponse } from "next/server"
import { refreshAllOrgRates } from "@/lib/exchange-rates"

export const dynamic = "force-dynamic"
export const maxDuration = 120

/** Daily European Central Bank reference rates for every organization (runs from /api/cron/daily). */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const result = await refreshAllOrgRates()
  return NextResponse.json({ ok: true, ...result })
}
