import { NextRequest, NextResponse } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { getPublicTransportJob } from "@/lib/transport"

type Params = { params: Promise<{ id: string }> }

/**
 * No requireApiSession() — this is the one deliberately public read in the
 * app, reached only by whoever has the shareable job link. getPublicTransportJob
 * returns a hand-picked, non-sensitive subset of fields; see its comment in
 * lib/transport.ts for exactly what's withheld and why.
 */
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { id } = await params
  const job = await getPublicTransportJob(id)
  if (!job) return NextResponse.json({ error: "Transport job not found" }, { status: 404 })
  return NextResponse.json(job)
})
