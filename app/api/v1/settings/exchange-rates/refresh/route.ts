import { NextResponse } from "next/server"
import { ApiAuthError, requireApiSession, withApiErrors } from "@/lib/api-auth"
import { refreshOrgRates, UnsupportedBaseCurrencyError } from "@/lib/exchange-rates"
import { PERMISSIONS } from "@/lib/rbac"

/** Pull today's European Central Bank reference rates now (also runs daily). */
export const POST = withApiErrors(async () => {
  const { orgId, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)
  try {
    const result = await refreshOrgRates(orgId)
    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof UnsupportedBaseCurrencyError) return NextResponse.json({ error: error.message }, { status: 422 })
    throw error
  }
})
