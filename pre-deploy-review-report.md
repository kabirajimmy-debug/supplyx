# Pre-Deploy Code Review — Phase 10

`pre-deploy-review.md` (like `master_prompt.md` and `jb-components.md` in Phase 1) returns a Varnish
`503 Backend.max_conn reached` page rather than a usable prompt — confirmed still broken at the start of
Phase 10. This report is a self-directed manual review performed in its place, covering the areas that
prompt was expected to check: tenant scoping, audit coverage, auth enforcement, and error handling.

## Critical issues found and fixed

1. **Cross-org PATCH returned a raw 500 instead of 400/404.** `withApiErrors` (`lib/api-auth.ts`) only
   special-cased `ApiAuthError`; a `ZodError` thrown by any route's `schema.parse(body)` fell through to
   the generic "Internal server error" 500 branch. Confirmed live: a malformed request to
   `PATCH /api/v1/suppliers/[id]` returned 500. Not a tenant-isolation leak (a *valid* body against another
   org's supplier ID still correctly returns 404, verified live with no data mutated), but a systemic
   error-handling gap affecting every route that validates its body with Zod. Fixed by adding a `ZodError`
   branch to `withApiErrors` that returns `400` with the validation issues.

2. **Four mutation routes were missing `logAudit()` calls**, violating the hard "every mutation through
   `logAudit()`" rule:
   - `app/api/v1/budgets/route.ts` (POST/upsert)
   - `app/api/v1/product-categories/route.ts` (POST)
   - `app/api/v1/work-centers/route.ts` (POST)
   - `lib/maintenance.ts`'s `consumeSparePart()` (the resulting inventory transaction was audited, but the
     `SparePartUsage` record itself was not)

   All four fixed and verified live — each now produces a real `AuditLog` row (confirmed via direct DB
   query, then cleaned up).

   Everything else that matched the "mutation route without `logAudit`" grep was a false positive: the
   audit call lives inside a shared helper the route delegates to (`recordInspection`,
   `postInventoryTransaction`, `completeProductionOrder`, `issueMaterials`, `completeWorkOrder`), or the
   route performs no DB mutation at all (`uploads/presign` only generates a presigned URL).

3. **Four components rendered raw `<table>` elements without an `overflow-x-auto` wrapper**, which would
   overflow the viewport on mobile instead of scrolling horizontally (the shared `ui/table.tsx` primitive
   used everywhere else wraps this automatically; these four bypassed it):
   - `components/billing/billing-view.tsx`
   - `components/manufacturing/material-availability.tsx`
   - `components/procurement/three-way-match.tsx`
   - `components/warehouses/cycle-count-panel.tsx`

   All four wrapped in `<div className="overflow-x-auto">`.

## Verified clean (no action needed)

- **Tenant scoping**: every `.ts` file under `app/api/v1` uses `tenantDb(orgId)` for tenant-owned models;
  the only two raw-`prisma` usages (`app/api/v1/billing/route.ts`, `app/api/webhooks/stripe/route.ts`) both
  key strictly off a server-verified `orgId` or Stripe's signed `customer` id, not client input.
- **Auth enforcement**: every route under `app/api/v1` calls `requireApiSession()`.
- **Cross-tenant attack test**: created a second throwaway org and, from its session, attempted a direct
  `GET`, `PATCH`, and status-`transition` against a real supplier ID belonging to the first org. All three
  correctly returned 404 with no data returned or mutated (confirmed org1's supplier `name` was untouched
  afterward).
- **Full §39 golden-path scenario**, run live end-to-end via the API against the dev server, then fully
  cleaned up: Requisition → submit/approve → RFQ → Quotation → Award → PO → submit/approve → Shipment
  (advanced through 4 real carrier milestones) → Warehouse Receipt (real `InventoryTransaction` row, stock
  correctly increased) → Supplier Invoice → 3-way match (`GET .../match` returned `MATCHED`) → Control
  Tower reflected the spend/inventory/shipment counts → `AuditLog` showed all 15 mutation steps in correct
  order.
- **Google OAuth wiring**: `POST /api/auth/sign-in/social` (provider: google) returns a real
  `accounts.google.com` authorization URL with the correct `client_id`, `redirect_uri`
  (`/api/auth/callback/google`), and PKCE challenge. Full interactive consent wasn't completed (requires a
  real browser + Google account — out of scope for this environment), so this confirms server-side
  configuration only, not the full click-through flow.
- **Email auth flow**: signup, OTP verification, login, and session handling have been exercised live
  repeatedly across every phase of this build, most recently in Phase 10's throwaway-org tests.

## Known limitations of this review

- No browser automation tool is available in this environment, so responsive design was verified by
  auditing Tailwind classes and layout structure (overflow wrapping, `md:hidden` mobile-nav gating), not by
  rendering pages at mobile viewport widths and visually inspecting them. The dashboard shell's mobile nav
  (`components/dashboard/top-bar.tsx`) uses a proper slide-out `Sheet` gated behind a `md:hidden` trigger —
  a real implementation, not a stub — but this was confirmed by reading the code, not by seeing it render.
- This review is not exhaustive of every file in the codebase; it targeted the categories the (broken)
  `pre-deploy-review.md` prompt was named for — tenant isolation, audit coverage, auth, and error handling —
  plus the responsive-design and full-scenario checklist items from `project-phases.md` Phase 10.
