import { API_SCOPES, INTEGRATION_API_BASE_PATH, INTEGRATION_API_VERSION, RATE_LIMIT_PER_MINUTE, type ApiScope } from "@/lib/integrations/scopes"

/**
 * The single description of the integration API. The documentation page in
 * Administration and the OpenAPI document served at
 * /api/integrations/v1/openapi.json are both generated from this file, so
 * they cannot drift apart. When a route under app/api/integrations/v1
 * changes, change its entry here in the same commit.
 */

export interface ApiField {
  name: string
  type: "string" | "number" | "integer" | "boolean" | "date-time" | "array" | "object"
  required?: boolean
  description: string
  enum?: readonly string[]
}

export interface ApiEndpoint {
  id: string
  group: string
  method: "GET" | "POST"
  /** Path below the base path, with `{param}` placeholders. */
  path: string
  summary: string
  description: string
  /** null = any valid key. */
  scope: ApiScope | null
  pathParams?: ApiField[]
  query?: ApiField[]
  body?: ApiField[]
  requestExample?: unknown
  responseStatus: 200 | 201
  responseExample: unknown
  /** Error codes specific to this endpoint (the common ones apply everywhere). */
  errors?: { status: number; code: string; when: string }[]
}

const PAGING: ApiField[] = [
  { name: "limit", type: "integer", description: "Rows per page, 1–200. Default 50." },
  { name: "cursor", type: "string", description: "The `nextCursor` from the previous page. Omit for the first page." },
]
const UPDATED_SINCE: ApiField = {
  name: "updatedSince",
  type: "date-time",
  description: "Only rows changed at or after this time (ISO 8601). Use it to sync incrementally.",
}

const SHIPMENT_EXAMPLE = {
  id: "cmwf2k9a10004x0vab1c2d3e4",
  referenceNumber: "SHP-000128",
  status: "IN_TRANSIT",
  mode: "sea",
  priority: "normal",
  shipmentType: "import",
  trackingRef: "MSKU7781234",
  bookingReference: "BK-55102",
  incoterm: "FOB",
  originPort: "Shanghai",
  originCity: "Shanghai",
  originCountry: "China",
  originLat: 31.2304,
  originLng: 121.4737,
  destPort: "Mombasa",
  destCity: "Mombasa",
  destCountry: "Kenya",
  destLat: -4.0435,
  destLng: 39.6682,
  etd: "2026-10-02T00:00:00.000Z",
  eta: "2026-11-05T00:00:00.000Z",
  poId: "cmwa1p0qz0001x0va9k8j7h6g",
  carrier: { id: "cmw9c4r1e0002x0va5t6y7u8i", name: "Maersk Line" },
  createdAt: "2026-09-20T09:14:11.000Z",
  updatedAt: "2026-10-03T06:02:45.000Z",
}

export const API_ENDPOINTS: ApiEndpoint[] = [
  {
    id: "ping",
    group: "Getting started",
    method: "GET",
    path: "/ping",
    summary: "Test the connection",
    description: "Confirms the key is valid and returns the organization it belongs to and the scopes it holds. Call this first when wiring up a new system.",
    scope: null,
    responseStatus: 200,
    responseExample: {
      ok: true,
      organization: { id: "cmw8org0000001x0va", name: "Acme Trading Ltd" },
      apiKey: { name: "Cold-room gateway", scopes: ["telemetry:write", "equipment:read"] },
      serverTime: "2026-11-16T08:30:00.000Z",
    },
  },
  {
    id: "list-products",
    group: "Master data",
    method: "GET",
    path: "/products",
    summary: "List products",
    description: "The product catalogue: SKU, unit of measure, barcode, HS code, cost and selling price, reorder point.",
    scope: "products:read",
    query: [
      ...PAGING,
      UPDATED_SINCE,
      { name: "sku", type: "string", description: "Exact SKU." },
      { name: "status", type: "string", description: "Filter by status.", enum: ["DRAFT", "ACTIVE", "DISCONTINUED"] },
    ],
    responseStatus: 200,
    responseExample: {
      data: [
        {
          id: "cmwa0prd0000ax0va1q2w3e4r",
          sku: "CEM-50KG",
          name: "Portland cement 50 kg",
          status: "ACTIVE",
          description: null,
          uom: "bag",
          barcode: "6001234567890",
          hsCode: "2523.29",
          countryOfOrigin: "Uganda",
          weightKg: 50,
          cost: 8.4,
          sellingPrice: 10.5,
          reorderPoint: 400,
          safetyStock: 150,
          category: { id: "cmw9cat0000bx0va", name: "Building materials" },
          supplierId: "cmw9sup0000cx0va",
          createdAt: "2026-08-31T17:02:10.000Z",
          updatedAt: "2026-11-02T10:44:31.000Z",
        },
      ],
      nextCursor: null,
    },
  },
  {
    id: "list-suppliers",
    group: "Master data",
    method: "GET",
    path: "/suppliers",
    summary: "List suppliers",
    description: "Suppliers with location, lead time and performance scores. Bank details and internal notes are never returned.",
    scope: "suppliers:read",
    query: [
      ...PAGING,
      UPDATED_SINCE,
      { name: "country", type: "string", description: "Exact country name as stored on the supplier." },
      { name: "status", type: "string", description: "Filter by onboarding status.", enum: ["APPLICATION", "VERIFICATION", "DOCUMENT_REVIEW", "APPROVAL", "ACTIVE", "REJECTED", "SUSPENDED"] },
    ],
    responseStatus: 200,
    responseExample: {
      data: [
        {
          id: "cmw9sup0000cx0va",
          name: "Hima Cement Ltd",
          country: "Uganda",
          address: "Plot 7, Kasese Industrial Area",
          website: "https://example.com",
          status: "ACTIVE",
          latitude: 0.1833,
          longitude: 30.0833,
          locationPrecision: "address",
          leadTimeDays: 7,
          moq: 100,
          incoterms: "EXW",
          currency: "UGX",
          riskScore: 32,
          qualityScore: 88,
          deliveryScore: 91,
          createdAt: "2026-08-31T17:00:00.000Z",
          updatedAt: "2026-11-14T10:01:12.000Z",
        },
      ],
      nextCursor: null,
    },
  },
  {
    id: "list-equipment",
    group: "Master data",
    method: "GET",
    path: "/equipment",
    summary: "List equipment",
    description: "The equipment register. Look a machine up by asset or serial number to get the `id` its sensor readings should carry.",
    scope: "equipment:read",
    query: [
      ...PAGING,
      UPDATED_SINCE,
      { name: "assetNumber", type: "string", description: "Exact asset number, e.g. EQ-00012." },
      { name: "serialNumber", type: "string", description: "Exact manufacturer serial number." },
      { name: "status", type: "string", description: "Filter by status.", enum: ["OPERATIONAL", "DOWN", "MAINTENANCE", "SCHEDULED_MAINTENANCE", "RETIRED"] },
    ],
    responseStatus: 200,
    responseExample: {
      data: [
        {
          id: "cmwb7eqp0000dx0va",
          assetNumber: "EQ-00012",
          name: "Cold room compressor 2",
          category: "Refrigeration",
          manufacturer: "Bitzer",
          model: "4NES-20Y",
          serialNumber: "BZ-2291-88",
          criticality: "HIGH",
          status: "OPERATIONAL",
          location: "Warehouse A — cold room",
          workCenter: null,
          createdAt: "2026-09-05T08:00:00.000Z",
          updatedAt: "2026-10-28T13:20:00.000Z",
        },
      ],
      nextCursor: null,
    },
  },
  {
    id: "list-inventory",
    group: "Inventory",
    method: "GET",
    path: "/inventory",
    summary: "Stock on hand",
    description: "Quantity on hand, reserved and available for every product × warehouse that has held stock. Computed live from the inventory ledger. Not paginated.",
    scope: "inventory:read",
    query: [
      { name: "warehouseId", type: "string", description: "Only this warehouse." },
      { name: "productId", type: "string", description: "Only this product." },
      { name: "sku", type: "string", description: "Only the product with this SKU (ignored when `productId` is given)." },
    ],
    responseStatus: 200,
    responseExample: {
      data: [
        {
          productId: "cmwa0prd0000ax0va1q2w3e4r",
          sku: "CEM-50KG",
          productName: "Portland cement 50 kg",
          uom: "bag",
          warehouseId: "cmw9wh00000ex0va",
          warehouseName: "Kampala Main",
          warehouseCode: "KLA-01",
          quantityOnHand: 1240,
          quantityReserved: 200,
          quantityAvailable: 1040,
          reorderPoint: 400,
        },
      ],
      asOf: "2026-11-16T08:30:00.000Z",
    },
  },
  {
    id: "list-purchase-orders",
    group: "Procurement",
    method: "GET",
    path: "/purchase-orders",
    summary: "List purchase orders",
    description: "Purchase orders with supplier, lines, quantities received so far and the order total.",
    scope: "purchase-orders:read",
    query: [
      ...PAGING,
      UPDATED_SINCE,
      { name: "status", type: "string", description: "Filter by status.", enum: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "PARTIALLY_RECEIVED", "RECEIVED", "CLOSED", "CANCELLED"] },
      { name: "supplierId", type: "string", description: "Only orders placed with this supplier." },
      { name: "poNumber", type: "string", description: "Exact PO number." },
    ],
    responseStatus: 200,
    responseExample: {
      data: [
        {
          id: "cmwa1p0qz0001x0va9k8j7h6g",
          poNumber: "PO-000231",
          status: "SENT",
          currency: "USD",
          incoterms: "FOB",
          isBlanket: false,
          supplier: { id: "cmw9sup0000cx0va", name: "Hima Cement Ltd", country: "Uganda" },
          lines: [{ id: "cmwa1l0000001x0va", productId: "cmwa0prd0000ax0va1q2w3e4r", sku: "CEM-50KG", description: "Portland cement 50 kg", quantity: 500, unitPrice: 8.4, quantityReceived: 0 }],
          total: 4200,
          createdAt: "2026-10-30T07:12:00.000Z",
          updatedAt: "2026-11-01T09:00:00.000Z",
        },
      ],
      nextCursor: null,
    },
  },
  {
    id: "list-shipments",
    group: "Logistics",
    method: "GET",
    path: "/shipments",
    summary: "List shipments",
    description: "Shipments with route, schedule and status. Filter by `trackingRef` or `referenceNumber` to find the shipment a tracker belongs to.",
    scope: "shipments:read",
    query: [
      ...PAGING,
      UPDATED_SINCE,
      { name: "status", type: "string", description: "Filter by stage.", enum: ["PLANNED", "BOOKED", "PICKUP", "AT_ORIGIN", "IN_TRANSIT", "AT_PORT", "CUSTOMS", "RELEASED", "IN_TRANSIT_INLAND", "DELIVERED"] },
      { name: "referenceNumber", type: "string", description: "Exact shipment reference." },
      { name: "trackingRef", type: "string", description: "Exact carrier tracking / container reference." },
    ],
    responseStatus: 200,
    responseExample: { data: [SHIPMENT_EXAMPLE], nextCursor: null },
  },
  {
    id: "get-shipment",
    group: "Logistics",
    method: "GET",
    path: "/shipments/{id}",
    summary: "Get one shipment",
    description: "A shipment with its milestone history and its 100 most recent GPS checkpoints (newest first).",
    scope: "shipments:read",
    pathParams: [{ name: "id", type: "string", required: true, description: "Shipment id." }],
    responseStatus: 200,
    responseExample: {
      data: {
        ...SHIPMENT_EXAMPLE,
        milestones: [{ id: "cmwf2m0000001x0va", status: "IN_TRANSIT", location: "Shanghai", note: "Vessel departed", createdAt: "2026-10-03T06:02:45.000Z" }],
        checkpoints: [{ id: "cmwh9c0000001x0va", lat: 6.9271, lng: 79.8612, note: "Colombo transshipment", source: "api:Container tracker", recordedAt: "2026-10-19T02:10:00.000Z" }],
      },
    },
    errors: [{ status: 404, code: "not_found", when: "No shipment with this id belongs to your organization." }],
  },
  {
    id: "create-checkpoint",
    group: "Logistics",
    method: "POST",
    path: "/shipments/{id}/checkpoints",
    summary: "Post a GPS checkpoint",
    description: "Records where a shipment is. The newest checkpoint becomes the shipment's live position on the logistics movements map, replacing the schedule-based estimate.",
    scope: "shipments:write",
    pathParams: [{ name: "id", type: "string", required: true, description: "Shipment id." }],
    body: [
      { name: "lat", type: "number", required: true, description: "Latitude, −90 to 90." },
      { name: "lng", type: "number", required: true, description: "Longitude, −180 to 180." },
      { name: "note", type: "string", description: "Free text, up to 300 characters." },
      { name: "recordedAt", type: "date-time", description: "When the position was taken. Defaults to now." },
    ],
    requestExample: { lat: 6.9271, lng: 79.8612, note: "Colombo transshipment", recordedAt: "2026-10-19T02:10:00Z" },
    responseStatus: 201,
    responseExample: { data: { id: "cmwh9c0000001x0va", lat: 6.9271, lng: 79.8612, note: "Colombo transshipment", source: "api:Container tracker", recordedAt: "2026-10-19T02:10:00.000Z" } },
    errors: [{ status: 404, code: "not_found", when: "No shipment with this id belongs to your organization." }],
  },
  {
    id: "create-telemetry",
    group: "IoT telemetry",
    method: "POST",
    path: "/telemetry",
    summary: "Send sensor readings",
    description:
      "Stores 1 to 500 readings per request. Each reading names the device, the metric and a numeric value, and may be tied to a piece of equipment, a shipment or a warehouse. The batch is all-or-nothing: if any referenced id is unknown, nothing is stored.",
    scope: "telemetry:write",
    body: [
      { name: "readings", type: "array", required: true, description: "1–500 readings (fields below)." },
      { name: "readings[].deviceId", type: "string", required: true, description: "Your identifier for the device (serial number, MAC address …), up to 100 characters." },
      { name: "readings[].metric", type: "string", required: true, description: "What was measured, e.g. temperature, humidity, vibration, fuel_level, door_open. Letters, numbers, dot, dash, underscore." },
      { name: "readings[].value", type: "number", required: true, description: "The measurement. Send booleans as 0 or 1." },
      { name: "readings[].unit", type: "string", description: "Unit label, e.g. C, %, mm/s." },
      { name: "readings[].equipmentId", type: "string", description: "Equipment the device is attached to." },
      { name: "readings[].shipmentId", type: "string", description: "Shipment the device travels with." },
      { name: "readings[].warehouseId", type: "string", description: "Warehouse the device is installed in." },
      { name: "readings[].lat", type: "number", description: "Latitude of the reading, if the device knows it." },
      { name: "readings[].lng", type: "number", description: "Longitude of the reading." },
      { name: "readings[].recordedAt", type: "date-time", description: "When the device took the measurement. Defaults to the time of receipt." },
    ],
    requestExample: {
      readings: [
        { deviceId: "coldroom-probe-01", metric: "temperature", value: 4.6, unit: "C", equipmentId: "cmwb7eqp0000dx0va", recordedAt: "2026-11-16T08:29:30Z" },
        { deviceId: "coldroom-probe-01", metric: "door_open", value: 0, equipmentId: "cmwb7eqp0000dx0va", recordedAt: "2026-11-16T08:29:30Z" },
      ],
    },
    responseStatus: 201,
    responseExample: { accepted: 2, receivedAt: "2026-11-16T08:29:31.412Z" },
    errors: [{ status: 422, code: "unknown_reference", when: "An equipmentId, shipmentId or warehouseId does not exist in your organization. Nothing was stored." }],
  },
  {
    id: "list-telemetry",
    group: "IoT telemetry",
    method: "GET",
    path: "/telemetry",
    summary: "Read sensor readings",
    description: "Stored readings, newest first.",
    scope: "telemetry:read",
    query: [
      ...PAGING,
      { name: "deviceId", type: "string", description: "Only this device." },
      { name: "metric", type: "string", description: "Only this metric." },
      { name: "equipmentId", type: "string", description: "Only readings tied to this equipment." },
      { name: "shipmentId", type: "string", description: "Only readings tied to this shipment." },
      { name: "warehouseId", type: "string", description: "Only readings tied to this warehouse." },
      { name: "from", type: "date-time", description: "Measured at or after this time." },
      { name: "to", type: "date-time", description: "Measured at or before this time." },
    ],
    responseStatus: 200,
    responseExample: {
      data: [
        {
          id: "cmwj1r0000001x0va",
          deviceId: "coldroom-probe-01",
          metric: "temperature",
          value: 4.6,
          unit: "C",
          equipmentId: "cmwb7eqp0000dx0va",
          shipmentId: null,
          warehouseId: null,
          lat: null,
          lng: null,
          recordedAt: "2026-11-16T08:29:30.000Z",
          receivedAt: "2026-11-16T08:29:31.412Z",
        },
      ],
      nextCursor: null,
    },
  },
]

/** Errors any endpoint can return. Every error body is `{ "error": { "code", "message", "details"? } }`. */
export const COMMON_ERRORS = [
  { status: 400, code: "invalid_request", when: "A parameter or body field is missing or malformed. `details` lists each field." },
  { status: 400, code: "invalid_json", when: "The request body is not valid JSON." },
  { status: 401, code: "missing_api_key", when: "No key was sent." },
  { status: 401, code: "invalid_api_key", when: "The key is not recognised." },
  { status: 401, code: "revoked_api_key", when: "The key was revoked in Administration." },
  { status: 401, code: "expired_api_key", when: "The key passed its expiry date." },
  { status: 403, code: "insufficient_scope", when: "The key does not hold the scope this endpoint needs." },
  { status: 403, code: "organization_restricted", when: "The organization's access is suspended, cancelled or expired." },
  { status: 429, code: "rate_limited", when: `More than ${RATE_LIMIT_PER_MINUTE} requests in one minute with the same key. Wait for the Retry-After seconds.` },
  { status: 500, code: "internal_error", when: "An unexpected failure on our side. Safe to retry." },
] as const

const OPENAPI_TYPES: Record<ApiField["type"], Record<string, unknown>> = {
  string: { type: "string" },
  number: { type: "number" },
  integer: { type: "integer" },
  boolean: { type: "boolean" },
  "date-time": { type: "string", format: "date-time" },
  array: { type: "array", items: {} },
  object: { type: "object" },
}

function fieldSchema(field: ApiField) {
  return { ...OPENAPI_TYPES[field.type], description: field.description, ...(field.enum ? { enum: field.enum } : {}) }
}

/** Body fields named `parent[].child` describe the items of the array field `parent`. */
function bodySchema(fields: ApiField[]) {
  const top = fields.filter((f) => !f.name.includes("[]."))
  return {
    type: "object",
    required: top.filter((f) => f.required).map((f) => f.name),
    properties: Object.fromEntries(
      top.map((f) => {
        const children = fields.filter((c) => c.name.startsWith(`${f.name}[].`))
        if (children.length === 0) return [f.name, fieldSchema(f)]
        return [
          f.name,
          {
            type: "array",
            description: f.description,
            items: {
              type: "object",
              required: children.filter((c) => c.required).map((c) => c.name.split("[].")[1]),
              properties: Object.fromEntries(children.map((c) => [c.name.split("[].")[1], fieldSchema(c)])),
            },
          },
        ]
      })
    ),
  }
}

/** The OpenAPI 3.1 document for the integration API, for import into Postman, Insomnia, code generators or an API gateway. */
export function buildOpenApiDocument(origin: string) {
  const errorResponse = (description: string) => ({ description, content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } })
  const paths: Record<string, Record<string, unknown>> = {}

  for (const endpoint of API_ENDPOINTS) {
    const operation = {
      operationId: endpoint.id,
      tags: [endpoint.group],
      summary: endpoint.summary,
      description: endpoint.scope ? `${endpoint.description}\n\nRequired scope: \`${endpoint.scope}\`.` : endpoint.description,
      security: [{ bearerAuth: [] }],
      parameters: [
        ...(endpoint.pathParams ?? []).map((p) => ({ name: p.name, in: "path", required: true, description: p.description, schema: OPENAPI_TYPES[p.type] })),
        ...(endpoint.query ?? []).map((p) => ({ name: p.name, in: "query", required: !!p.required, description: p.description, schema: { ...OPENAPI_TYPES[p.type], ...(p.enum ? { enum: p.enum } : {}) } })),
      ],
      ...(endpoint.body
        ? { requestBody: { required: true, content: { "application/json": { schema: bodySchema(endpoint.body), example: endpoint.requestExample } } } }
        : {}),
      responses: {
        [String(endpoint.responseStatus)]: { description: "Success", content: { "application/json": { schema: { type: "object" }, example: endpoint.responseExample } } },
        "400": errorResponse("The request is not valid"),
        "401": errorResponse("Missing, invalid, revoked or expired API key"),
        "403": errorResponse("The key lacks the required scope, or the organization is restricted"),
        ...Object.fromEntries((endpoint.errors ?? []).map((e) => [String(e.status), errorResponse(e.when)])),
        "429": errorResponse("Rate limit exceeded"),
      },
    }
    paths[endpoint.path] = { ...(paths[endpoint.path] ?? {}), [endpoint.method.toLowerCase()]: operation }
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "Global Supply Chain Cloud — Integration API",
      version: INTEGRATION_API_VERSION,
      description:
        "Connect IoT devices, ERPs, carrier platforms and other systems to your organization's supply chain data. Authenticate with an organization API key created under Administration → API & Developers.",
    },
    servers: [{ url: `${origin}${INTEGRATION_API_BASE_PATH}` }],
    tags: [...new Set(API_ENDPOINTS.map((e) => e.group))].map((name) => ({ name })),
    paths,
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", description: `Organization API key. Scopes: ${Object.keys(API_SCOPES).join(", ")}.` },
      },
      schemas: {
        Error: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "object",
              required: ["code", "message"],
              properties: {
                code: { type: "string", enum: [...new Set([...COMMON_ERRORS.map((e) => e.code), "not_found", "unknown_reference"])] },
                message: { type: "string" },
                details: { type: "array", items: { type: "object", properties: { field: { type: "string" }, message: { type: "string" } } } },
              },
            },
          },
        },
      },
    },
  }
}
