# Global Supply Chain Cloud — Project Description

## What This App Does
Global Supply Chain Cloud is a multi-tenant SaaS platform that gives manufacturing and trading organizations complete, real-time visibility across their supply chain — from purchase requisition and supplier sourcing, through production, shipping, customs, and warehousing, to final inventory availability. It replaces spreadsheets and disconnected emails with one connected system covering procurement, logistics, manufacturing, and maintenance, billed on a per-transaction usage basis so it scales with a customer's actual activity.

## Target Users
- **Primary user:** Procurement, supply chain, and operations teams inside a manufacturing or trading company — they create requisitions, run RFQs, issue POs, track shipments, manage inventory, and monitor production/maintenance.
- **Secondary user:** Supplier contacts (respond to RFQs, confirm POs, upload shipping documents), Freight Forwarders / Transporters (update shipment milestones), Warehouse staff (receiving, put-away, stock counts) — all operate as scoped, lower-permission roles inside the buying organization's tenant.
- **Tertiary user:** Org Admin / CEO — configures roles, approval workflows, and views the Control Tower executive dashboard.

## Core Value Proposition
One platform replaces disconnected spreadsheets, emails, and point tools across procurement, logistics, manufacturing, and maintenance — giving supply chain teams a single source of truth and real-time exception visibility, priced to match actual usage rather than flat per-seat fees.

## User Roles & Permissions
- **Super Admin (platform-level):** Manages all tenant organizations, billing, platform health.
- **Organization Admin / CEO:** Full access within their org; configures roles, workflows, billing plan.
- **Procurement Manager / Officer:** Creates and approves requisitions, RFQs, POs; manages supplier relationships.
- **Supply Chain / Logistics Manager:** Manages shipments, containers, customs documents, freight costs.
- **Warehouse Manager / Staff:** Receiving, put-away, stock counts, transfers.
- **Inventory Manager:** Stock levels, reorder points, adjustments, valuation.
- **Manufacturing Manager / Planner:** BOMs, routings, production/work orders, MRP.
- **Maintenance Manager / Technician:** Equipment register, PM/CM work orders, spare parts.
- **Finance Manager / Accountant:** Landed cost, supplier invoices, payment status, budget vs actual.
- **Supplier (external, scoped):** Views/responds to their own RFQs and POs only; uploads shipping/quality documents.
- **Freight Forwarder / Transporter (external, scoped):** Updates shipment status/milestones on assigned shipments only.
- **Quality Inspector:** Records incoming/in-process/final inspections, non-conformances.
- Organizations can define **custom roles** with granular, permission-based access at the org/branch/department level.

## Features — Complete List
1. **Multi-tenant organization management** — isolated orgs, branches, warehouses, currencies, fiscal periods.
2. **Authentication & RBAC** — email/password + Google OAuth, role- and permission-based access, user invitations, audit logging, MFA-ready.
3. **Supplier management** — full profile (certifications, MOQ, lead time, Incoterms, bank details, risk/quality/delivery scores), onboarding workflow, supplier portal.
4. **Product/item master** — SKU, HS code, UOM, batch/lot & serial tracking, barcode/QR, configurable attributes.
5. **Procurement (Procure-to-Pay)** — Requisition → Approval → RFQ → Quotations → Comparison → PO → Goods Receipt → 3-way match.
6. **Sourcing engine** — supplier matching, RFQ generation, multi-supplier quote comparison with landed-cost-based scoring and supplier recommendation.
7. **Contract management** — supplier/purchase contracts, framework agreements, expiry & renewal alerts.
8. **International trade** — HS codes, Incoterms, duties/taxes, customs documents, certificates of origin, commercial invoices, bills of lading, landed cost calculation.
9. **Logistics & shipment tracking** — shipment/container creation, milestone tracking (Planned → Delivered), freight cost tracking, carrier abstraction layer with a realistic mock provider.
10. **Warehouse management** — zones/racks/bins, receiving, put-away, picking/packing, cycle counts, damaged/returned stock, barcode/QR scanning.
11. **Inventory management** — real-time multi-location stock, safety stock/reorder points, valuation, movement history, stockout/overstock dashboard.
12. **Manufacturing** — Bill of Materials, routings, work centers, production/work orders, material issue, basic MRP, scrap tracking.
13. **Quality management** — inspection plans, incoming/in-process/final inspection, non-conformance & corrective actions, supplier quality history.
14. **Maintenance** — equipment register, preventive & corrective work orders, spare parts, technician assignment, downtime tracking (IoT-ready architecture).
15. **Finance & landed cost** — freight/insurance/duty/handling cost capture, landed cost formula, supplier invoice matching, budget vs actual.
16. **Supply Chain Control Tower** — executive KPI dashboard (spend, delayed POs/shipments, inventory value, on-time delivery, supplier performance) with drill-down.
17. **Risk management** — configurable risk scoring (Low/Medium/Critical) across supplier, inventory, shipment, contract, and currency exposure dimensions.
18. **AI Supply Chain Assistant** — natural-language Q&A over the org's own procurement/supplier/shipment/inventory data (read-only in V1), fully tenant- and permission-scoped, provider-abstracted.
19. **Document management** — secure upload/versioning attached to any entity (PO, shipment, contract, invoice, inspection).
20. **Notifications** — in-app (V1 wired), email via Resend (V1 wired); SMS/push architecture stubbed for later.
21. **Configurable workflow engine** — approval chains by threshold/role for requisitions, POs, contracts, invoices.
22. **Reporting & analytics** — spend, supplier performance, PPV, inventory turnover, logistics cost, landed cost, exportable to CSV/Excel/PDF.
23. **Global search** — cross-entity search respecting tenant/permission boundaries.
24. **Audit trail** — immutable who/what/when/before/after logging on all critical transactions.
25. **Usage-based billing** — Stripe metered billing on PO-created and shipment-created events, with a billing/usage dashboard per org.

## Data Model
- **Organization:** id, name, country, currency, fiscalYearStart, plan/billingStatus, createdAt
- **User:** id, orgId, name, email, googleId, roleId, status, lastLoginAt
- **Role / Permission:** id, orgId (null for system roles), name, permissions[] (custom roles supported)
- **Supplier:** id, orgId, name, country, contacts[], certifications[], MOQ, leadTimeDays, incoterms, riskScore, qualityScore, deliveryScore, status
- **Product:** id, orgId, sku, name, category, uom, hsCode, countryOfOrigin, cost, sellingPrice, batchTracked (bool), supplierId
- **Requisition / RFQ / Quotation:** id, orgId, requestedBy, status, lines[] (productId, qty, targetPrice), approvals[]
- **PurchaseOrder / POLine:** id, orgId, supplierId, status, incoterms, currency; POLine (productId, qty, unitPrice, receivedQty)
- **Contract:** id, orgId, supplierId, type, startDate, endDate, value, terms, status
- **Shipment / Container / ShipmentMilestone:** Shipment (id, orgId, poId, mode, originPort, destPort, eta, etd, status); Container (id, shipmentId, containerNo, sealNo); Milestone (id, shipmentId, status, timestamp, location)
- **CustomsDocument:** id, shipmentId, type, fileUrl, status
- **Warehouse / WarehouseZone / InventoryTransaction:** Warehouse (id, orgId, name, address); InventoryTransaction (id, orgId, productId, warehouseId, type [receipt/issue/adjustment/transfer], qty, timestamp)
- **BOM / Routing / ProductionOrder:** BOM (id, orgId, productId, components[]); ProductionOrder (id, orgId, productId, qty, status, workCenterId)
- **Equipment / MaintenanceWorkOrder:** Equipment (id, orgId, name, location); MaintenanceWorkOrder (id, equipmentId, type [PM/CM], status, technicianId, scheduledAt)
- **Invoice / Payment:** id, orgId, supplierId or customerId, amount, currency, status, dueDate
- **UsageEvent:** id, orgId, eventType [po_created, shipment_created], stripeMeterEventId, timestamp
- **Notification:** id, orgId, userId, type, message, read (bool)
- **Document:** id, orgId, entityType, entityId, fileUrl, uploadedBy
- **AuditLog:** id, orgId, userId, action, entityType, entityId, before (jsonb), after (jsonb), timestamp
- **Relationships:** An Organization has many Users, Suppliers, Products, POs, Shipments, Warehouses, Equipment (all tenant-scoped via `orgId`). A PurchaseOrder belongs to an Organization + Supplier and has many POLines. A Shipment references a PurchaseOrder and has many Containers and ShipmentMilestones. A ProductionOrder references a Product and a BOM. An InventoryTransaction references a Product + Warehouse. A MaintenanceWorkOrder references Equipment.

## Pages / Screens
1. `/` — Marketing landing page (product overview, pricing by usage, CTA to sign up)
2. `/login`, `/signup` — Auth pages (email/password + Google OAuth)
3. `/dashboard` — Control Tower: KPI cards, delayed POs/shipments, spend chart, risk panel
4. `/dashboard/suppliers` — Supplier list (Data Table), `/dashboard/suppliers/[id]` — Supplier detail + performance history
5. `/dashboard/products` — Item master list, `/dashboard/products/[id]` — Product detail
6. `/dashboard/procurement/requisitions` — Requisition list + create/edit form + approval flow
7. `/dashboard/procurement/rfqs` — RFQ list, `/dashboard/procurement/rfqs/[id]` — RFQ detail + quote comparison
8. `/dashboard/procurement/purchase-orders` — PO list, `/dashboard/procurement/purchase-orders/[id]` — PO detail + goods receipt + 3-way match
9. `/dashboard/contracts` — Contract list + expiry alerts
10. `/dashboard/logistics/shipments` — Shipment list (map view), `/dashboard/logistics/shipments/[id]` — Shipment detail + milestones + customs docs
11. `/dashboard/warehouses` — Warehouse list, `/dashboard/warehouses/[id]` — Zones/bins, receiving, cycle counts
12. `/dashboard/inventory` — Inventory dashboard (stock levels, low stock, aging)
13. `/dashboard/manufacturing/boms`, `/dashboard/manufacturing/production-orders` — BOM & production order management
14. `/dashboard/maintenance/equipment`, `/dashboard/maintenance/work-orders` — Equipment register & maintenance work orders
15. `/dashboard/quality` — Inspection plans & non-conformance records
16. `/dashboard/finance` — Landed cost, supplier invoices, budget vs actual
17. `/dashboard/risk` — Risk register with scored exceptions
18. `/dashboard/reports` — Report builder (filters, export CSV/Excel/PDF)
19. `/dashboard/documents` — Central document library
20. `/dashboard/admin/roles`, `/dashboard/admin/users`, `/dashboard/admin/billing` — Org administration & usage billing
21. `/dashboard/ai` — AI Supply Chain Assistant chat panel (also docked globally, FleetX-style)
22. `/supplier-portal` — Scoped external portal for supplier users (their RFQs/POs only)

## Integrations
- **Auth:** Better Auth + Google OAuth
- **Email:** Resend
- **Payments:** Stripe — **usage/metered billing** (metered on `po_created` and `shipment_created` events, not flat subscription)
- **File uploads:** Cloudflare R2
- **AI features:** Vercel AI SDK (provider-abstracted; read-only Q&A over org-scoped data in V1)
- **Dark mode:** No — skip ThemeProvider and next-themes entirely

## JB Components to Install
- Form fallback: `pnpm dlx shadcn@latest add https://vibekit.desishub.com/r/form.json`
- Better Auth UI: `pnpm dlx shadcn@latest add https://better-auth-ui.desishub.com/r/auth-components.json`
- Data Table: `pnpm dlx shadcn@latest add https://jb.desishub.com/r/data-table.json`
- Zustand state helper (used for multi-step RFQ/PO builder wizards): `pnpm dlx shadcn@latest add https://jb.desishub.com/r/zustand-cart.json`
- Stripe UI (adapted for metered billing / usage dashboard, not cart checkout): `pnpm dlx shadcn@latest add https://stripe-ui-component.desishub.com/r/stripe-ui-component.json`
- File Storage UI (R2): `pnpm dlx shadcn@latest add https://file-storage.desishub.com/r/file-storage.json`

## Out of Scope (v1)
- Full B2B marketplace / public network discovery of suppliers, forwarders, inspectors (§28) — architecture stubbed only
- Blockchain-based traceability, IoT machine monitoring, GPS fleet tracking, computer-vision quality inspection, ESG/carbon/Scope 1-2-3 reporting, digital product passports — clean extension points only, not built
- ML-based demand forecasting model — data model and extension point exist; no working model in V1
- SMS and push notifications — architecture/interfaces only, not wired to a live provider
- GraphQL API — REST + OpenAPI only in V1
- Live carrier tracking APIs — provider abstraction layer + realistic mock provider in V1; real carrier integrations added later
