import { NextRequest, NextResponse } from "next/server"
import { runBackup } from "@/lib/backup/full-backup"

export const dynamic = "force-dynamic"
export const maxDuration = 300

/**
 * Daily at 01:00 UTC (see vercel.json): a full, encrypted database backup to
 * object storage, kept 30 days. Guarded by CRON_SECRET like the other cron
 * routes. A failure returns 500 so it shows up in the platform's cron logs —
 * check those weekly; see docs/backup-and-recovery.md.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization")
  if (!process.env.CRON_SECRET || authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    return NextResponse.json({ ok: true, ...(await runBackup()) })
  } catch (error) {
    console.error("[backup] failed:", error)
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "Backup failed" }, { status: 500 })
  }
}
