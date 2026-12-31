/**
 * Scopes an integration API key can be granted. Kept free of server-only
 * imports so the admin screen and the documentation can list them too.
 * `resource:read` lists/reads, `resource:write` creates.
 */
export const API_SCOPES = {
  "products:read": "Read the product catalogue",
  "inventory:read": "Read stock on hand per product and warehouse",
  "suppliers:read": "Read suppliers (no bank details)",
  "purchase-orders:read": "Read purchase orders and their lines",
  "shipments:read": "Read shipments and their tracking checkpoints",
  "shipments:write": "Post GPS checkpoints for a shipment",
  "equipment:read": "Read the equipment register",
  "telemetry:read": "Read sensor readings",
  "telemetry:write": "Send sensor readings from devices",
} as const

export type ApiScope = keyof typeof API_SCOPES
export const API_SCOPE_KEYS = Object.keys(API_SCOPES) as ApiScope[]

export const API_KEY_PREFIX = "sx_live_"

/** Requests allowed per key per minute. */
export const RATE_LIMIT_PER_MINUTE = 300

export const INTEGRATION_API_BASE_PATH = "/api/integrations/v1"
export const INTEGRATION_API_VERSION = "1.0.0"
