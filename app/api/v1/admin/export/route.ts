import { ApiAuthError, requireApiSession, withApiErrors } from "@/lib/api-auth"
import { logAudit } from "@/lib/audit"
import { exportOrganization } from "@/lib/backup/org-export"
import { PERMISSIONS } from "@/lib/rbac"

export const dynamic = "force-dynamic"
export const maxDuration = 120

/**
 * Download everything this organization owns as one archive (gzipped text:
 * a JSON header line, then `table<TAB>row-as-JSON` per row). Password hashes,
 * sessions and API key hashes are never included. Audit-logged.
 */
export const GET = withApiErrors(async () => {
  const { orgId, user, permissions } = await requireApiSession()
  if (!permissions.includes(PERMISSIONS.ADMIN.MANAGE_ORG)) throw new ApiAuthError("Not authorized", 403)

  const { archive, header, rows } = await exportOrganization(orgId)
  await logAudit({ orgId, userId: user.id, action: "export", entityType: "Organization", entityId: orgId, after: { rows, tables: Object.keys(header.tables).length } })

  const slug = (header.organization?.name ?? "organization").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "organization"
  return new Response(new Uint8Array(archive), {
    headers: {
      "Content-Type": "application/gzip",
      "Content-Disposition": `attachment; filename="${slug}-data-${header.createdAt.slice(0, 10)}.sxexport.gz"`,
      "Content-Length": String(archive.length),
      "Cache-Control": "no-store",
    },
  })
})
