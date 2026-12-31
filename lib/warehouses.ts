import { tenantDb } from "@/lib/tenant-db"
import { countryCode } from "@/lib/country-codes"

/** e.g. "WH-KE-001" — a permanent internal facility code, independent of the warehouse name. */
export async function nextWarehouseCode(orgId: string, country?: string | null) {
  const db = tenantDb(orgId)
  const count = await db.warehouse.count()
  return `WH-${countryCode(country)}-${String(count + 1).padStart(3, "0")}`
}
