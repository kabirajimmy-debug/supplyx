import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { invalidateTag } from "@/lib/cache"
import { releaseReceipt } from "@/lib/goods-in"

type Params = { params: Promise<{ id: string }> }

const schema = z.object({
  notes: z.string().trim().max(1000).optional().nullable(),
  lines: z.array(z.object({ lineId: z.string(), qtyAccepted: z.coerce.number().min(0), qtyRejected: z.coerce.number().min(0) })).min(1),
})

export const POST = withApiErrors(async (request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params
  const result = await releaseReceipt(orgId, user.id, id, schema.parse(await request.json()))
  await invalidateTag(orgId, "purchase-orders")
  return NextResponse.json(result)
})
