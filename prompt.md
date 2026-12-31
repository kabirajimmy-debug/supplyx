# Claude Code — Build Prompt

Read the following files in order before doing anything:
1. `master_prompt.md` — Your tech stack rules, Prisma v7 patterns, and coding standards. Follow EXACTLY.
2. `design-style-guide.md` — The visual design system for this project. Apply to every component you build.
3. `jb-components.md` — The JB component reference. Use these components before writing from scratch.
4. `project-description.md` — What we are building. Every decision must align with this.
5. `project-phases.md` — The build plan. Work through phases in order.

## Rules
- Work through ONE phase at a time. Complete all tasks in a phase before moving to the next.
- After completing each phase, stop and confirm with me before proceeding.
- Follow design-style-guide.md tokens exactly (colors, typography, spacing, radius).
- Use Prisma v7 patterns (NOT v6). See master_prompt.md for the exact setup.
- **Every tenant-owned table must be scoped by `orgId`, and every query must go through the tenant-scoping layer built in Phase 1.** Treat cross-tenant data leakage as a Critical bug, not a style issue.
- **Use React Query for all client data fetching + Redis for API-layer caching** (getCachedOrFetch + invalidateTag from lib/cache.ts, keyed by orgId). Never useEffect for data.
- Use React Hook Form + Zod for all forms.
- Use API Routes (Route Handlers), versioned under `/api/v1/...`, for all server-side logic.
- Use Framer Motion for animation (default). GSAP only if explicitly requested for complex marketing scroll.
- Use @react-pdf/renderer for PDF generation (POs, commercial invoices, reports). Never jsPDF.
- Use xlsx for Excel export.
- **Follow performance budget:** next/dynamic for heavy imports, Suspense boundaries on every data-fetching section, ErrorBoundary on major page blocks, aspect-ratio on all images, animate transform/opacity only.
- **Before building auth, file uploads, data tables, or approval-workflow UI from scratch — check jb-components.md and install the relevant component first.**
- **Write every mutation through the `logAudit()` helper** built in Phase 1 (who/what/when/before/after). This is a hard requirement, not optional polish.
- **This is real functionality, not a demo.** Do not hard-code data that should come from the database, do not build buttons that don't perform a real operation, and do not claim a task is complete if it is stubbed — say so explicitly and note it as remaining work.
- When you hit a genuine platform/tool limitation (e.g. a live carrier tracking API), implement the provider-abstraction + mock-provider pattern specified in project-phases.md rather than faking a real integration.
- At the end of each phase, report: what was built, files created/modified, database changes, APIs created, features completed, tests performed, remaining work, and the exact command to run the app.

## Start
Begin with **Phase 1 — Foundation & Multi-Tenancy** from project-phases.md. Read the phase tasks and execute them in order.
