import { prisma } from "@/lib/prisma"

/**
 * Every tenant-owned table and its org-scoping field. Register every new
 * tenant-owned model here the moment it's added to schema.prisma — this map
 * is what makes tenant isolation automatic instead of something each API
 * route has to remember to do by hand.
 *
 * `allowNullOrg: true` means org-less rows (platform-level rows, e.g. system
 * roles shared across all orgs) are visible for *filter*-style reads
 * (findMany/findFirst/count/...). Unique-selector operations (findUnique,
 * update, delete) always scope strictly to the current org regardless of
 * this flag — a tenant client should never be able to update/delete a
 * shared system row, and a plain `{ id, orgId }` sibling filter can't
 * express "or null" the way a nested OR can, so it isn't attempted here.
 */
const TENANT_SCOPED_MODELS: Record<string, { field: string; allowNullOrg?: boolean }> = {
  User: { field: "orgId" },
  Role: { field: "orgId", allowNullOrg: true },
  AuditLog: { field: "orgId" },
  Notification: { field: "orgId" },
  Document: { field: "orgId" },
  Supplier: { field: "orgId" },
  Product: { field: "orgId" },
  ProductCategory: { field: "orgId" },
  ApprovalWorkflow: { field: "orgId" },
  ApprovalRequest: { field: "orgId" },
  Requisition: { field: "orgId" },
  RFQ: { field: "orgId" },
  Quotation: { field: "orgId" },
  PurchaseOrder: { field: "orgId" },
  GoodsReceipt: { field: "orgId" },
  SupplierInvoice: { field: "orgId" },
  Contract: { field: "orgId" },
  Shipment: { field: "orgId" },
  Warehouse: { field: "orgId" },
  InventoryTransaction: { field: "orgId" },
  StockCount: { field: "orgId" },
  BOM: { field: "orgId" },
  WorkCenter: { field: "orgId" },
  Routing: { field: "orgId" },
  ProductionOrder: { field: "orgId" },
  InspectionPlan: { field: "orgId" },
  Inspection: { field: "orgId" },
  NonConformance: { field: "orgId" },
  Equipment: { field: "orgId" },
  MaintenanceWorkOrder: { field: "orgId" },
  DowntimeLog: { field: "orgId" },
  Budget: { field: "orgId" },
  UsageEvent: { field: "orgId" },
  AiSuggestionLog: { field: "orgId" },
  Carrier: { field: "orgId" },
  MaintenancePlan: { field: "orgId" },
  TechnicianProfile: { field: "orgId" },
  MaintenanceTeam: { field: "orgId" },
  MaintenanceRequest: { field: "orgId" },
  EquipmentInspection: { field: "orgId" },
  MaintenanceVendor: { field: "orgId" },
  TransportJob: { field: "orgId" },
  ProofOfDelivery: { field: "orgId" },
  IntegrationSettings: { field: "orgId" },
  HsCode: { field: "orgId" },
  TradePermit: { field: "orgId" },
  StockReservation: { field: "orgId" },
  CustomsDeclaration: { field: "orgId" },
  TradingProfile: { field: "orgId" },
  MarketplaceListing: { field: "orgId" },
  AIConversation: { field: "orgId" },
  OrganizationSustainabilityProfile: { field: "orgId" },
  SupplierSustainabilityRequest: { field: "orgId" },
  AgentSetting: { field: "orgId" },
  AgentAssignment: { field: "orgId" },
  AgentReport: { field: "orgId" },
  AgentActionRequest: { field: "orgId" },
  AgentMemory: { field: "orgId" },
  SupplierIntelligenceRecord: { field: "orgId" },
  ApiKey: { field: "orgId" },
  SensorReading: { field: "orgId" },
  SupplierPayment: { field: "orgId" },
  TaxRate: { field: "orgId" },
  ExchangeRate: { field: "orgId" },
  Customer: { field: "orgId" },
  SalesOrder: { field: "orgId" },
  SalesInvoice: { field: "orgId" },
  CustomerPayment: { field: "orgId" },
  SupplierSite: { field: "orgId" },
  ProductSource: { field: "orgId" },
  SupplierLink: { field: "orgId" },
  DeliveryNote: { field: "orgId" },
  LandedCost: { field: "orgId" },
  LedgerAccount: { field: "orgId" },
  JournalEntry: { field: "orgId" },
  CustomerReturn: { field: "orgId" },
  SupplierReturn: { field: "orgId" },
  AdvanceShippingNotice: { field: "orgId" },
  PriceList: { field: "orgId" },
  FiscalIntegration: { field: "orgId" },
  FiscalSubmission: { field: "orgId" },
  PaymentIntegration: { field: "orgId" },
  MobileMoneyRequest: { field: "orgId" },
  DocumentEmail: { field: "orgId" },
}

// SupplierContact/SupplierDocument/SupplierCertification carry no orgId of
// their own (they're scoped via supplierId -> Supplier.orgId) — always
// reach them through nested writes/reads under a tenant-scoped
// `supplier`, never as a standalone top-level model call. Same rule for
// CustomsDeclarationLine and CustomsDeclarationDocument (scoped via
// declarationId -> CustomsDeclaration.orgId) — always reach them nested
// under a tenant-scoped `customsDeclaration`, never as a standalone
// db.customsDeclarationLine / db.customsDeclarationDocument call.

// Container carries no orgId of its own either (scoped via shipmentId ->
// Shipment.orgId) — always reach it nested under a tenant-scoped `shipment`
// (e.g. shipment._count.containers), never as a standalone db.container call.

// AIMessage carries no orgId of its own either (scoped via conversationId ->
// AIConversation.orgId) — always reach it nested under a tenant-scoped
// `aiConversation`, never as a standalone db.aIMessage call.

// DocumentChunk is NOT registered here even though it has its own orgId —
// pgvector's <=> distance operator has no Prisma query-builder equivalent,
// so every read/write against document_chunks goes through raw $queryRaw
// SQL in lib/ai/knowledge.ts, which manually includes "orgId = $1" in every
// statement instead of relying on tenantDb()'s automatic scoping.

// findUnique/findUniqueOrThrow/update/delete take a `WhereUniqueInput`, which
// requires an actual unique field (id, email, ...) as a literal top-level key
// in `where` — wrapping it in AND/OR strips that recognition and Prisma
// rejects the query. So these get the tenant clause merged as a sibling key
// instead of nested.
const UNIQUE_WHERE_OPS = new Set(["findUnique", "findUniqueOrThrow", "update", "delete"])

// findFirst/findMany/count/aggregate/groupBy/updateMany/deleteMany take a
// regular (non-unique) `WhereInput`, which supports arbitrary AND/OR nesting.
const FILTER_WHERE_OPS = new Set([
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
  "updateMany",
  "deleteMany",
])

function mergeUniqueWhere(where: unknown, orgId: string, field: string) {
  return { ...(where as Record<string, unknown>), [field]: orgId }
}

function mergeFilterWhere(where: unknown, orgId: string, allowNullOrg: boolean | undefined, field: string) {
  const tenantClause = allowNullOrg
    ? { OR: [{ [field]: orgId }, { [field]: null }] }
    : { [field]: orgId }
  return where ? { AND: [where, tenantClause] } : tenantClause
}

/**
 * Returns a Prisma client that is hard-scoped to a single organization: every
 * read is filtered to that org, every write is force-stamped with that org's
 * id, and `orgId` can never be changed on update. This is the ONLY way
 * application code (API routes, server actions) should touch tenant-owned
 * tables — never import `prisma` from `lib/prisma.ts` directly for those
 * models.
 */
export function tenantDb(orgId: string) {
  if (!orgId) {
    throw new Error("tenantDb() requires a non-empty orgId")
  }

  return prisma.$extends({
    name: "tenant-scoping",
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          const config = model ? TENANT_SCOPED_MODELS[model] : undefined
          if (!config) return query(args)

          if (
            model === "AuditLog" &&
            ["update", "updateMany", "delete", "deleteMany", "upsert"].includes(operation)
          ) {
            throw new Error("AuditLog is append-only: use logAudit() to create records, never update or delete them.")
          }

          const { field, allowNullOrg } = config
          const a = args as Record<string, unknown>

          if (UNIQUE_WHERE_OPS.has(operation)) {
            a.where = mergeUniqueWhere(a.where, orgId, field)
          } else if (FILTER_WHERE_OPS.has(operation)) {
            a.where = mergeFilterWhere(a.where, orgId, allowNullOrg, field)
          }

          if (operation === "create") {
            a.data = { ...(a.data as Record<string, unknown>), [field]: orgId }
          }

          if (operation === "createMany") {
            const data = a.data as Record<string, unknown> | Record<string, unknown>[]
            a.data = Array.isArray(data)
              ? data.map((row) => ({ ...row, [field]: orgId }))
              : { ...data, [field]: orgId }
          }

          if (operation === "update" || operation === "updateMany") {
            const data = a.data as Record<string, unknown>
            if (data && field in data) delete data[field] // orgId is immutable once written
          }

          if (operation === "upsert") {
            a.where = mergeUniqueWhere(a.where, orgId, field)
            a.create = { ...(a.create as Record<string, unknown>), [field]: orgId }
            const updateData = a.update as Record<string, unknown>
            if (updateData && field in updateData) delete updateData[field]
          }

          return query(a as never)
        },
      },
    },
  })
}

export type TenantDb = ReturnType<typeof tenantDb>
