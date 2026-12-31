# Global Supply Chain Cloud — Build Phases

> This platform is enterprise-scale. Phases go deeper than VibeKit's default 6 — work through them strictly in order, and do not start a phase until the previous one's Dependencies are satisfied. Do not fake or stub a task marked without "(stub)" — if it can't be completed for real, stop and report the limitation instead of claiming completion.

## Phase 1 — Foundation & Multi-Tenancy
**Goal:** Project scaffolded, design system applied, multi-tenant data model in place, Redis cache configured, auth + RBAC working.

### Tasks
- [ ] Initialize Next.js 16 + shadcn/ui in ONE step: `pnpm dlx shadcn@latest init --preset b0 --template next`. **Do NOT use `--src-dir`** — flat root layout (`app/`, `components/`, `lib/`), no `src/` wrapper.
- [ ] Confirm tsconfig has `"paths": { "@/*": ["./*"] }`.
- [ ] Install Form fallback: `pnpm dlx shadcn@latest add https://vibekit.desishub.com/r/form.json`.
- [ ] Create `.env.example` (committed) and `.env.local` (gitignored) with EVERY env var needed (Database, Redis, Better Auth, Google OAuth, Resend, Stripe, R2). Comment each with what it is and where to get it.
- [ ] Add `.env.local` to `.gitignore`.
- [ ] Set up Prisma v7 with Neon PostgreSQL. Design the schema so **every tenant-owned table carries an `orgId` foreign key**, and add a Prisma middleware / query-extension layer that automatically scopes all reads/writes to the current user's `orgId` — this is the tenant-isolation backbone for the entire app.
- [ ] Set up Upstash Redis cache client in `lib/cache.ts` with `getCachedOrFetch()` and `invalidateTag()` wrappers, keyed by `orgId` to avoid cross-tenant cache leaks.
- [ ] Apply design-style-guide.md tokens to globals.css (Tailwind v4 CSS-first `@theme`, no tailwind.config.ts).
- [ ] Create root layout: correct font, QueryClientProvider. **No ThemeProvider/next-themes — dark mode is not supported.**
- [ ] Build sidebar layout (collapsible; sections: Dashboard, Procurement, Suppliers, Products, Logistics, Warehouses, Inventory, Manufacturing, Maintenance, Quality, Finance, Risk, Reports, Documents, Administration).
- [ ] Build page header (breadcrumb + title + actions) and a global org switcher for users belonging to multiple orgs.
- [ ] Install JB Better Auth UI: `pnpm dlx shadcn@latest add https://better-auth-ui.desishub.com/r/auth-components.json`.
- [ ] **Integrate installed auth files into existing routes — do NOT overwrite existing `page.tsx`/`layout.tsx`. Edit and merge.**
- [ ] Configure Better Auth env vars (BETTER_AUTH_SECRET, BETTER_AUTH_URL, GOOGLE_CLIENT_ID/SECRET).
- [ ] Build Organization model + signup flow that creates an Organization on first signup (organization-per-tenant, not shared).
- [ ] Build Role & Permission tables with seeded system roles (Org Admin, Procurement Manager/Officer, Supply Chain/Logistics Manager, Warehouse Manager/Staff, Inventory Manager, Manufacturing Manager, Maintenance Manager/Technician, Finance Manager/Accountant, Quality Inspector, Supplier, Freight Forwarder) plus support for org-defined custom roles.
- [ ] Create protected route middleware (`middleware.ts`) — edge-level auth + org-membership check before any dashboard route renders.
- [ ] Build custom 404, error, and loading pages.
- [ ] Build the AuditLog table + a `logAudit()` helper (who/what/when/before/after) and call it from every mutation added in later phases. Audit records must be write-once/append-only (no update/delete from the app layer).
- [ ] Verify: signup creates a new isolated org, login/OAuth work, a user from Org A cannot query Org B's data even via direct API calls.

### Dependencies
- Neon database created, DATABASE_URL set
- Upstash Redis database created, credentials set
- Resend account created, RESEND_API_KEY set
- Google OAuth app created, client ID/secret set

---

## Phase 2 — Suppliers & Product Master
**Goal:** Supplier and item master data fully modeled, seeded, and manageable.

### Tasks
- [ ] Define Prisma models: Supplier, SupplierContact, SupplierDocument, SupplierCertification, Product, ProductCategory.
- [ ] Run `pnpm db:push && pnpm db:generate`.
- [ ] Install JB Data Table: `pnpm dlx shadcn@latest add https://jb.desishub.com/r/data-table.json`.
- [ ] Build API routes with Redis caching + pagination: `/api/v1/suppliers`, `/api/v1/products`.
- [ ] Build Supplier onboarding workflow (Application → Verification → Document Review → Approval → Active), each transition audit-logged.
- [ ] Build Supplier list (Data Table: search/filter/pagination/Excel+PDF export) and detail page (profile, documents, risk/quality/delivery score, transaction history).
- [ ] Build Product list and detail page (SKU, HS code, UOM, batch/serial tracking flag, barcode/QR).
- [ ] Build create/edit forms (React Hook Form + Zod), each wrapped in Suspense + ErrorBoundary.
- [ ] Add empty states and loading skeletons.
- [ ] `prisma/seed.ts`: seed "Efficraft Industrial Supply Ltd" org with 30+ suppliers across Uganda, Kenya, Tanzania, China, India, UAE, Germany, UK, US, and 50+ products.

### Dependencies
- Phase 1 complete (multi-tenancy, auth, RBAC)

---

## Phase 3 — Procurement & Sourcing
**Goal:** Full procure-to-PO workflow functioning with real approval logic and quote comparison.

### Tasks
- [ ] Define models: Requisition, RequisitionLine, RFQ, RFQSupplierInvite, Quotation, QuotationLine, PurchaseOrder, POLine, Contract.
- [ ] Build the configurable **workflow engine**: approval-chain rules by threshold + role (e.g. Requisition > $10,000 → Procurement Manager → Finance Manager → CEO), stored as data, not hard-coded per org.
- [ ] Build Requisition create/approve flow.
- [ ] Build RFQ creation + multi-supplier invite (supplier users see only their own invited RFQs in the supplier portal).
- [ ] Build Quotation submission (supplier-side) and a **comparison view**: price, MOQ, lead time, Incoterms, quality/risk score, and a calculated **estimated landed cost** per quote, with a recommended-supplier flag from a configurable scoring formula.
- [ ] Build PO generation from a selected quotation, PO amendments, blanket POs.
- [ ] Build Goods Receipt against a PO and **3-way match** (PO vs Goods Receipt vs Supplier Invoice), flagging mismatches.
- [ ] Build Contract module: framework agreements, dates/value/terms, expiry & renewal alerts (in-app + email).
- [ ] Spend analysis view (by supplier, category, time period).
- [ ] Verify: full Requisition → RFQ → Quote → PO → Receipt → 3-way-match path works with real approvals and updates the audit trail at each step.

### Dependencies
- Phase 2 complete (suppliers + products exist)

---

## Phase 4 — Logistics, Shipments & International Trade
**Goal:** Shipments trackable end-to-end with customs documentation and landed cost feeding Finance.

### Tasks
- [ ] Define models: Shipment, Container, ShipmentMilestone, CustomsDocument, FreightCost.
- [ ] Build a **carrier/tracking provider abstraction layer** (interface + adapter pattern) with a realistic **mock provider** generating milestone updates, since live carrier APIs are out of scope for V1.
- [ ] Build Shipment creation from a confirmed PO; container assignment (container no., seal no.).
- [ ] Build milestone status pipeline: Planned → Booked → Pickup → At Origin → In Transit → At Port → Customs → Released → In Transit Inland → Delivered, each transition audit-logged and notification-triggering.
- [ ] Build customs document upload (certificate of origin, commercial invoice, packing list, bill of lading / airway bill) tied to a shipment.
- [ ] Build landed cost calculation: `Purchase Cost + Freight + Insurance + Duties + Taxes + Handling + Other Costs`, feeding into Phase 6 Finance.
- [ ] Build shipment list with a **map view** (origin/destination, current leg) and detail page (milestones timeline, documents, responsible parties).
- [ ] Verify: a PO can be turned into a shipment, moved through all milestones via the mock provider, and produces a landed cost figure.

### Dependencies
- Phase 3 complete (POs exist to ship against)

---

## Phase 5 — Warehouse & Inventory
**Goal:** Goods received into a shipment/PO update real, queryable inventory.

### Tasks
- [ ] Define models: Warehouse, WarehouseZone, Bin, InventoryTransaction, StockCount.
- [ ] Build Warehouse → Zone → Bin structure and receiving flow: Shipment/PO Arrival → Goods Receipt → Quality Check → Put-away → Available Inventory.
- [ ] Build picking/packing/dispatch flows, transfers between warehouses, cycle counts, damaged-stock and returns handling.
- [ ] Build barcode/QR scan input (camera-based, using device camera in browser) for receiving and cycle counts.
- [ ] Build Inventory dashboard: current stock, low stock, out of stock, overstock, slow/fast moving, in-transit, by warehouse and product.
- [ ] Wire reorder-point logic: when stock crosses the reorder point, create a notification and a suggested Requisition draft.
- [ ] Verify: receiving a shipment increases warehouse stock; a sales/production consumption event decreases it; the dashboard reflects real transactions, not hard-coded numbers.

### Dependencies
- Phase 4 complete (shipments can arrive to receive against); Phase 2 complete (products exist)

---

## Phase 6 — Manufacturing
**Goal:** Bill of materials and production orders consume inventory and produce finished goods.

### Tasks
- [ ] Define models: BOM, BOMComponent, WorkCenter, Routing, ProductionOrder, MaterialIssue.
- [ ] Build BOM editor (component products + quantities per finished product) and routing/work-center setup.
- [ ] Build Production Order flow: create order → material requirement check against Inventory (Phase 5) → material issue (decrements inventory) → production receipt (increments finished-good inventory) → scrap recording.
- [ ] Build basic MRP: given open production orders + BOMs, calculate net material requirements and flag shortfalls against current stock.
- [ ] Link Quality inspection (Phase 7) into the production receipt step for in-process/final inspection.
- [ ] Verify: creating and completing a production order actually debits component inventory and credits finished-good inventory.

### Dependencies
- Phase 5 complete (inventory transactions exist to consume/produce against)

---

## Phase 7 — Quality & Maintenance
**Goal:** Inspections and equipment maintenance are tracked against real receiving/production events.

### Tasks
- [ ] Define models: InspectionPlan, Inspection, NonConformance, CorrectiveAction, Equipment, MaintenanceWorkOrder, SparePart.
- [ ] Build incoming inspection (tied to Goods Receipt), in-process/final inspection (tied to Production Order), and non-conformance + corrective action recording, rolling up into supplier quality history/scores (feeds back into Phase 2/3 supplier scoring).
- [ ] Build Equipment register (used in Phase 6 work centers) with maintenance history.
- [ ] Build Preventive Maintenance scheduling (recurring work orders) and Corrective Maintenance work order creation (ad hoc, e.g. from a downtime report), with technician assignment and spare-parts consumption against Inventory.
- [ ] Build a downtime log and machine availability metric.
- [ ] Note in code comments the extension point for future IoT sensor data feeding PM schedules automatically — do not build a fake IoT integration.
- [ ] Verify: an inspection failure creates a Non-Conformance record; a maintenance work order consuming a spare part decrements inventory.

### Dependencies
- Phase 6 complete (production events exist to inspect); Phase 5 complete (inventory to consume spare parts from)

---

## Phase 8 — Finance, Control Tower, Risk & AI Assistant
**Goal:** Executive visibility, financial rollups, risk scoring, and the AI assistant are live.

### Tasks
- [ ] Build Finance views: supplier invoice list + 3-way match status, landed cost breakdown per shipment, budget vs actual by category.
- [ ] Build the **Supply Chain Control Tower** dashboard: total spend, open/delayed POs, active/delayed shipments, inventory value, stockouts, supplier performance, average lead time, on-time delivery %, all computed from real data with drill-down into the underlying records.
- [ ] Build the **Risk Register**: configurable risk scoring (Low/Medium/High/Critical) across supplier delay/quality, price increase, stockout, excess inventory, shipment/customs delay, single-source-supplier, and contract-expiry dimensions.
- [ ] Build the **AI Supply Chain Assistant**: provider-abstracted (Vercel AI SDK), chat UI docked globally (FleetX-style panel), read-only tool-calling over the requesting user's own `orgId`-scoped data only — never cross-tenant. Support example queries: underperforming suppliers, delayed POs, upcoming stockouts, lowest landed-cost supplier for an RFQ, YTD spend by category, at-risk shipments.
- [ ] Build Reporting engine: procurement spend, supplier performance, PPV, inventory turnover, stock aging, logistics cost, landed cost — filterable by date range, exportable to CSV/Excel/PDF.
- [ ] Build global search across suppliers/products/POs/RFQs/shipments/containers/invoices, permission- and tenant-scoped.
- [ ] Verify: the Control Tower reflects live counts from Phases 2–7, the AI assistant answers correctly from one org's data and refuses/has no access to another org's data.

### Dependencies
- Phases 2–7 complete (there must be real data to report on and reason over)

---

## Phase 9 — Billing (Usage-Based)
**Goal:** Organizations are metered and billed per transaction via Stripe.

### Tasks
- [ ] Configure Stripe env vars (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET).
- [ ] Set up a Stripe metered/usage-based price (e.g. per `po_created` event, per `shipment_created` event) — not a flat subscription.
- [ ] Build a `UsageEvent` table and emit a usage record whenever a PO or Shipment is created; report events to Stripe's usage/meter API.
- [ ] Build the org Billing page: current usage this period, projected cost, invoice history.
- [ ] Set up Stripe webhook handler at `/api/webhooks/stripe` for invoice/payment events.
- [ ] Verify: creating a PO or Shipment produces a corresponding Stripe usage record and the Billing page reflects it.

### Dependencies
- Phase 3 complete (POs) and Phase 4 complete (Shipments) — these are the billable events

---

## Phase 10 — Polish & Deploy
**Goal:** App is production-ready and live.

### Tasks
- [ ] Test all CRUD operations end-to-end across every module.
- [ ] Run tenant-isolation tests specifically: attempt cross-org data access via API and UI, confirm all attempts fail.
- [ ] Test auth flows (email + Google OAuth) on mobile and desktop.
- [ ] Test the full §39 scenario end-to-end in one pass: Requisition → RFQ → Quotes → PO → Production (if applicable) → Shipment → Customs → Warehouse Receipt → Inventory Update → Invoice Match → Control Tower reflects it → Audit trail shows every step.
- [ ] Verify responsive design on mobile for all list/detail pages.
- [ ] **Run pre-deploy code review:** paste the prompt from `pre-deploy-review.md` into Claude Code. Address every Critical issue. Save the report to `pre-deploy-review-report.md`.
- [ ] Set all environment variables in Vercel.
- [ ] Apply Prisma migrations to production database.
- [ ] Deploy to Vercel; configure Cloudflare DNS + custom domain.
- [ ] Verify Resend sending domain.
- [ ] Run the production checklist below.

### Production Checklist
- [ ] All env vars set in Vercel
- [ ] Database migrations applied to production
- [ ] Auth flows (email + Google) work on production URL
- [ ] Custom domain live with SSL
- [ ] Emails land in inbox (not spam)
- [ ] File uploads (R2) work in production
- [ ] Stripe usage events reporting correctly in production
- [ ] Cross-tenant isolation verified in production
- [ ] 404 and error pages styled
