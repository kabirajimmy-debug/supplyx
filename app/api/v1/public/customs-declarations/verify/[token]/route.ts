import { NextRequest, NextResponse } from "next/server"
import { withApiErrors } from "@/lib/api-auth"
import { getPublicDeclarationVerification } from "@/lib/customs-declarations"

type Params = { params: Promise<{ token: string }> }

// No-login "scan to verify" endpoint — deliberately no requireApiSession()
// here, mirroring the public RFQ-invite/transport-quote route pattern.
export const GET = withApiErrors(async (_request: NextRequest, { params }: Params) => {
  const { token } = await params
  const result = await getPublicDeclarationVerification(token)
  if (!result) return NextResponse.json({ error: "No verified declaration found for this code" }, { status: 404 })
  return NextResponse.json(result)
})
