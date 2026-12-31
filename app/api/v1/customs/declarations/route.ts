import { NextRequest, NextResponse } from "next/server"
import { requireApiSession, withApiErrors } from "@/lib/api-auth"
import { listDeclarations, createDeclaration, prefillFromShipment, CustomsDeclarationError } from "@/lib/customs-declarations"
import { customsDeclarationSchema } from "@/lib/validations/customs"

export const GET = withApiErrors(async (request: NextRequest) => {
  const { orgId } = await requireApiSession()
  const params = request.nextUrl.searchParams
  const declarations = await listDeclarations(orgId, {
    declarationType: params.get("type") ?? undefined,
    status: params.get("status") ?? undefined,
    q: params.get("q") ?? undefined,
    shipmentId: params.get("shipmentId") ?? undefined,
    includeAllVersions: params.get("includeAllVersions") === "true",
  })
  return NextResponse.json({ declarations })
})

export const POST = withApiErrors(async (request: NextRequest) => {
  const { orgId, user } = await requireApiSession()
  const body = await request.json()

  try {
    let payload = body
    if (body.fromShipmentId) {
      const prefill = await prefillFromShipment(orgId, body.fromShipmentId, body.declarationType)
      payload = { ...prefill, ...body }
      delete payload.fromShipmentId
    }
    const data = customsDeclarationSchema.parse(payload)
    const declaration = await createDeclaration(orgId, user.id, data)
    return NextResponse.json(declaration, { status: 201 })
  } catch (error) {
    if (error instanceof CustomsDeclarationError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    throw error
  }
})
