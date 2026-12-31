/**
 * System roles seeded once (orgId: null) and shared by reference across every
 * organization. Orgs can additionally define their own custom roles
 * (Role rows with orgId set) — see prisma/schema.prisma's Role model.
 */
export const SYSTEM_ROLE_ORG_ADMIN = "Org Admin"
export const SYSTEM_ROLE_PROCUREMENT_MANAGER = "Procurement Manager"
export const SYSTEM_ROLE_PROCUREMENT_OFFICER = "Procurement Officer"
export const SYSTEM_ROLE_LOGISTICS_MANAGER = "Supply Chain / Logistics Manager"
export const SYSTEM_ROLE_WAREHOUSE_MANAGER = "Warehouse Manager"
export const SYSTEM_ROLE_WAREHOUSE_STAFF = "Warehouse Staff"
export const SYSTEM_ROLE_INVENTORY_MANAGER = "Inventory Manager"
export const SYSTEM_ROLE_MANUFACTURING_MANAGER = "Manufacturing Manager"
export const SYSTEM_ROLE_MAINTENANCE_MANAGER = "Maintenance Manager"
export const SYSTEM_ROLE_MAINTENANCE_TECHNICIAN = "Maintenance Technician"
export const SYSTEM_ROLE_FINANCE_MANAGER = "Finance Manager"
export const SYSTEM_ROLE_QUALITY_INSPECTOR = "Quality Inspector"
export const SYSTEM_ROLE_SUPPLIER = "Supplier"
export const SYSTEM_ROLE_FREIGHT_FORWARDER = "Freight Forwarder"

export const SYSTEM_ROLES = [
  SYSTEM_ROLE_ORG_ADMIN,
  SYSTEM_ROLE_PROCUREMENT_MANAGER,
  SYSTEM_ROLE_PROCUREMENT_OFFICER,
  SYSTEM_ROLE_LOGISTICS_MANAGER,
  SYSTEM_ROLE_WAREHOUSE_MANAGER,
  SYSTEM_ROLE_WAREHOUSE_STAFF,
  SYSTEM_ROLE_INVENTORY_MANAGER,
  SYSTEM_ROLE_MANUFACTURING_MANAGER,
  SYSTEM_ROLE_MAINTENANCE_MANAGER,
  SYSTEM_ROLE_MAINTENANCE_TECHNICIAN,
  SYSTEM_ROLE_FINANCE_MANAGER,
  SYSTEM_ROLE_QUALITY_INSPECTOR,
  SYSTEM_ROLE_SUPPLIER,
  SYSTEM_ROLE_FREIGHT_FORWARDER,
] as const

/**
 * Permission strings are "module:action". Modules are added incrementally as
 * each phase builds them; PERMISSIONS.ADMIN.* are the only ones enforced in
 * Phase 1 (org/user/role administration).
 */
export const PERMISSIONS = {
  ADMIN: {
    MANAGE_USERS: "admin:manage_users",
    MANAGE_ROLES: "admin:manage_roles",
    MANAGE_ORG: "admin:manage_org",
    VIEW_BILLING: "admin:view_billing",
  },
} as const

/** Default permission grants for each seeded system role. */
export const SYSTEM_ROLE_PERMISSIONS: Record<string, string[]> = {
  [SYSTEM_ROLE_ORG_ADMIN]: Object.values(PERMISSIONS.ADMIN),
  [SYSTEM_ROLE_PROCUREMENT_MANAGER]: [],
  [SYSTEM_ROLE_PROCUREMENT_OFFICER]: [],
  [SYSTEM_ROLE_LOGISTICS_MANAGER]: [],
  [SYSTEM_ROLE_WAREHOUSE_MANAGER]: [],
  [SYSTEM_ROLE_WAREHOUSE_STAFF]: [],
  [SYSTEM_ROLE_INVENTORY_MANAGER]: [],
  [SYSTEM_ROLE_MANUFACTURING_MANAGER]: [],
  [SYSTEM_ROLE_MAINTENANCE_MANAGER]: [],
  [SYSTEM_ROLE_MAINTENANCE_TECHNICIAN]: [],
  [SYSTEM_ROLE_FINANCE_MANAGER]: [],
  [SYSTEM_ROLE_QUALITY_INSPECTOR]: [],
  [SYSTEM_ROLE_SUPPLIER]: [],
  [SYSTEM_ROLE_FREIGHT_FORWARDER]: [],
}

export function hasPermission(userPermissions: string[], permission: string) {
  return userPermissions.includes(permission)
}

/**
 * The moderate per-module permission granularity a custom role can grant
 * beyond PERMISSIONS.ADMIN.* — "{module}:view" and "{module}:manage" per
 * lib/modules.ts's MODULE_KEYS. Not currently enforced by any module route
 * (that would mean touching every one of ~172 API routes — see the SaaS
 * foundation plan's explicitly-deferred list); this exists so the roles UI
 * has a real, consistent permission catalog to assign today, ready for
 * per-route enforcement to be added incrementally later.
 */
export function modulePermissionKeys(moduleKey: string): [string, string] {
  return [`${moduleKey}:view`, `${moduleKey}:manage`]
}
