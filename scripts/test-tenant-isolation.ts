/**
 * The brief's explicitly-named "MOST IMPORTANT TEST": creates/uses two real,
 * isolated organizations (seeded by prisma/seed.ts) and asserts that the
 * actual production tenantDb(orgA) can never see orgB's rows, and vice
 * versa, across every tenant-scoped model that has data in both. Run:
 *
 *   pnpm exec tsx scripts/test-tenant-isolation.ts
 *
 * Exits non-zero on any failure so it can be wired into CI later.
 */
import { config } from "dotenv"

const ORG_A_SLUG = "efficraft-industrial-supply"
const ORG_B_SLUG = "northwind-manufacturing"

async function main() {
  config({ path: ".env" })
  config({ path: ".env.local", override: true })

  // Dynamic imports, deferred until after dotenv has loaded DATABASE_URL —
  // a static top-level import of lib/tenant-db.ts (which itself imports
  // lib/prisma.ts) would construct its PrismaPg adapter from
  // process.env.DATABASE_URL before the config() calls above ever run, due
  // to ES module static-import hoisting. Dynamic import() isn't hoisted —
  // it only evaluates when actually awaited here, after env is loaded — so
  // this still exercises the real, production tenantDb() implementation
  // rather than a reimplementation of it.
  const { tenantDb } = await import("@/lib/tenant-db")
  const { prisma } = await import("@/lib/prisma")

  const orgA = await prisma.organization.findUnique({ where: { slug: ORG_A_SLUG } })
  const orgB = await prisma.organization.findUnique({ where: { slug: ORG_B_SLUG } })
  if (!orgA || !orgB) {
    console.error("Both demo orgs must exist first — run `pnpm db:seed`.")
    process.exit(1)
  }
  console.log(`Tenant A: ${orgA.name} (${orgA.id})`)
  console.log(`Tenant B: ${orgB.name} (${orgB.id})`)

  // Models with rows in both seeded orgs, per prisma/seed.ts.
  const modelsToCheck = ["supplier", "product"] as const

  let failures = 0

  for (const model of modelsToCheck) {
    const dbA = tenantDb(orgA.id) as unknown as Record<string, { findMany: (args: unknown) => Promise<{ orgId: string }[]> }>
    const dbB = tenantDb(orgB.id) as unknown as Record<string, { findMany: (args: unknown) => Promise<{ orgId: string }[]> }>

    // No `where` at all — exactly what a real /api/v1/* route does. If
    // tenantDb's automatic scoping were ever broken, this would return both
    // orgs' rows instead of just the caller's own.
    const rowsSeenByA = await dbA[model].findMany({ select: { orgId: true } })
    const rowsSeenByB = await dbB[model].findMany({ select: { orgId: true } })

    const leakedIntoA = rowsSeenByA.filter((r) => r.orgId !== orgA.id)
    const leakedIntoB = rowsSeenByB.filter((r) => r.orgId !== orgB.id)

    if (rowsSeenByA.length === 0 || rowsSeenByB.length === 0) {
      console.warn(`⚠ ${model}: one or both orgs have zero rows — can't meaningfully test isolation for this model. Re-run \`pnpm db:seed\`.`)
      continue
    }

    if (leakedIntoA.length > 0) {
      console.error(`✗ FAIL — ${model}: Tenant A's scoped client returned ${leakedIntoA.length} row(s) belonging to another org.`)
      failures++
    } else {
      console.log(`✓ ${model}: Tenant A sees only its own ${rowsSeenByA.length} row(s).`)
    }

    if (leakedIntoB.length > 0) {
      console.error(`✗ FAIL — ${model}: Tenant B's scoped client returned ${leakedIntoB.length} row(s) belonging to another org.`)
      failures++
    } else {
      console.log(`✓ ${model}: Tenant B sees only its own ${rowsSeenByB.length} row(s).`)
    }
  }

  // Cross-tenant ID guessing: Tenant A trying to fetch one of Tenant B's own
  // supplier ids by primary key must come back empty, not the row.
  const orgBSupplier = await prisma.supplier.findFirst({ where: { orgId: orgB.id } })
  if (orgBSupplier) {
    const dbA = tenantDb(orgA.id)
    const found = await dbA.supplier.findUnique({ where: { id: orgBSupplier.id } })
    if (found) {
      console.error(`✗ FAIL — Tenant A fetched Tenant B's supplier ${orgBSupplier.id} by direct ID.`)
      failures++
    } else {
      console.log("✓ Tenant A cannot fetch Tenant B's supplier by direct ID.")
    }
  }

  await prisma.$disconnect()

  if (failures > 0) {
    console.error(`\n${failures} tenant-isolation failure(s) detected.`)
    process.exit(1)
  }
  console.log("\nAll tenant-isolation checks passed.")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
