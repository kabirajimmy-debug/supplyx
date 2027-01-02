import { NextRequest, NextResponse } from "next/server"
import { handleMobileMoneyCallback } from "@/lib/mobile-money"

type Params = { params: Promise<{ provider: string }> }

/**
 * Provider callback. The body is only used to find which request it is
 * about; the status is then fetched from the provider itself, so a forged
 * callback can't mark anything paid. Always answers 200 so providers don't retry forever.
 */
async function handle(request: NextRequest, { params }: Params) {
  const { provider } = await params
  if (provider !== "mtn" && provider !== "airtel") return NextResponse.json({ ok: false }, { status: 404 })
  const body = (await request.json().catch(() => null)) as { transaction?: { id?: string } } | null
  const ref = request.nextUrl.searchParams.get("ref") || body?.transaction?.id || null
  if (ref && /^[0-9a-f-]{36}$/i.test(ref)) {
    try {
      await handleMobileMoneyCallback(ref)
    } catch {
      // Status is re-checked from the invoice screen; nothing to tell the provider.
    }
  }
  return NextResponse.json({ ok: true })
}

export const POST = handle
export const PUT = handle
