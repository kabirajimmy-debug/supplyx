/**
 * Sustainable Supply Chain Data Capture security tests, mirroring
 * test-tenant-isolation.ts/test-trade-isolation.ts/test-ai-isolation.ts.
 * Covers: a private supplier's SupplierSustainabilityRequest rows must
 * never leak to another org's tenantDb(); an OrganizationSustainabilityProfile
 * must never be readable cross-tenant except through
 * getPublishedSustainabilityProfile(), and only when isPublished is true.
 *
 * Run: pnpm exec tsx scripts/test-sustainability-isolation.ts
 * Exits non-zero on any failure so it can be wired into CI later.
 */
import { config } from "dotenv"

async function main() {
  config({ path: ".env" })
  config({ path: ".env.local", override: true })
  const { prisma } = await import("@/lib/prisma")
  const { tenantDb } = await import("@/lib/tenant-db")
  const { getPublishedSustainabilityProfile } = await import("@/lib/sustainability")

  const northwind = await prisma.organization.findUnique({ where: { slug: "northwind-manufacturing" } })
  const efficraft = await prisma.organization.findUnique({ where: { slug: "efficraft-industrial-supply" } })

  let failures = 0

  // 1. Efficraft's tenantDb must never see Northwind's SupplierSustainabilityRequest rows.
  const leaked = await tenantDb(efficraft!.id).supplierSustainabilityRequest.findMany({})
  if (leaked.length > 0) {
    console.error(`✗ FAIL — Efficraft's tenantDb() returned ${leaked.length} of Northwind's sustainability requests.`)
    failures++
  } else {
    console.log("✓ SupplierSustainabilityRequest: Efficraft's tenantDb() sees 0 of Northwind's rows.")
  }

  // 2. Northwind's own OrganizationSustainabilityProfile must not be readable via Efficraft's tenantDb.
  const leakedProfile = await tenantDb(efficraft!.id).organizationSustainabilityProfile.findUnique({ where: { orgId: northwind!.id } })
  if (leakedProfile) {
    console.error("✗ FAIL — Efficraft's tenantDb() fetched Northwind's OrganizationSustainabilityProfile by orgId.")
    failures++
  } else {
    console.log("✓ OrganizationSustainabilityProfile: Efficraft's tenantDb() cannot fetch Northwind's profile directly.")
  }

  // 3. The cross-tenant read helper correctly requires isPublished — set Efficraft's own profile unpublished and confirm it's invisible.
  await tenantDb(efficraft!.id).organizationSustainabilityProfile.upsert({
    where: { orgId: efficraft!.id },
    create: { orgId: efficraft!.id, environmentalCertifications: [], socialCertifications: [], governanceCertifications: [], evidenceUrls: [], isPublished: false },
    update: { isPublished: false },
  })
  const hiddenRead = await getPublishedSustainabilityProfile(efficraft!.id)
  if (hiddenRead) {
    console.error("✗ FAIL — getPublishedSustainabilityProfile() returned an unpublished profile.")
    failures++
  } else {
    console.log("✓ getPublishedSustainabilityProfile(): correctly returns nothing for an unpublished profile.")
  }

  // Confirm Northwind's (published) profile IS visible through the same reader (proves it's not just always-false).
  const visibleRead = await getPublishedSustainabilityProfile(northwind!.id)
  if (!visibleRead) {
    console.error("✗ FAIL — getPublishedSustainabilityProfile() did not return Northwind's actually-published profile.")
    failures++
  } else {
    console.log("✓ getPublishedSustainabilityProfile(): correctly returns Northwind's published profile.")
  }

  await tenantDb(efficraft!.id).organizationSustainabilityProfile.delete({ where: { orgId: efficraft!.id } })
  await prisma.$disconnect()

  if (failures > 0) {
    console.error(`\n${failures} sustainability-isolation failure(s) detected.`)
    process.exit(1)
  }
  console.log("\nAll sustainability-isolation checks passed.")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
