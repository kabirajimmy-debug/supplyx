import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { sendRfqToSuppliers, RfqError } from "@/lib/rfqs"

type Params = { params: Promise<{ id: string }> }

/** Manual (re)send — for suppliers added after creation, or when the automatic send-on-create failed. */
export const POST = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { orgId, user } = await requireApiSession()
  const { id } = await params

  try {
    const results = await sendRfqToSuppliers(orgId, user.id, id)
    return NextResponse.json({ results })
  } catch (error) {
    if (error instanceof RfqError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    throw error
  }
})
