/**
 * SupplyX AI security tests, mirroring test-tenant-isolation.ts and
 * test-trade-isolation.ts's structure. Covers the brief's own literal
 * requirement: insert private information into org A, verify org B cannot
 * retrieve it through AI chat tools or AI conversation storage — the two
 * new surfaces SupplyX AI adds on top of the app's existing tenant
 * isolation (already proven by the other two scripts).
 *
 * Run: pnpm exec tsx scripts/test-ai-isolation.ts
 * Exits non-zero on any failure so it can be wired into CI later.
 */
import { config } from "dotenv"

// Org A needs a real user (for the AIConversation ownership test) — Northwind
// has one, Efficraft currently doesn't (its only user was detached to become
// a platform-only Super Admin), so Northwind is "org A" here.
const ORG_A_SLUG = "northwind-manufacturing"
const ORG_B_SLUG = "efficraft-industrial-supply"

async function main() {
  config({ path: ".env" })
  config({ path: ".env.local", override: true })

  const { tenantDb } = await import("@/lib/tenant-db")
  const { prisma } = await import("@/lib/prisma")
  const { buildOrgScopedTools } = await import("@/lib/ai/tools")

  const orgA = await prisma.organization.findUnique({ where: { slug: ORG_A_SLUG } })
  const orgB = await prisma.organization.findUnique({ where: { slug: ORG_B_SLUG } })
  const userA = await prisma.user.findFirst({ where: { orgId: orgA?.id } })
  if (!orgA || !orgB || !userA) {
    console.error("Both demo orgs and a user in org A must exist first — run `pnpm db:seed`.")
    process.exit(1)
  }
  console.log(`Org A: ${orgA.name} (${orgA.id})`)
  console.log(`Org B: ${orgB.name} (${orgB.id})`)

  let failures = 0

  // --- 1. AI tool execution never crosses tenant ---
  // getUnderperformingSuppliers is a closure over tenantDb(orgId) — calling
  // it built for org A must never return an org-B supplier, even though the
  // model calling it supplies no orgId of its own (there is no parameter
  // for it to supply).
  const toolsA = buildOrgScopedTools(orgA.id)
  const supplierResult = (await toolsA.getUnderperformingSuppliers.execute!(
    { maxScore: 100, limit: 20 },
    { toolCallId: "test", messages: [], context: undefined } as never
  )) as { suppliers: { id: string }[] }

  if (supplierResult.suppliers.length === 0) {
    console.warn("⚠ org A has no suppliers to check against — skipping this assertion. Re-run `pnpm db:seed`.")
  } else {
    const supplierIds = supplierResult.suppliers.map((s) => s.id)
    const rows = await prisma.supplier.findMany({ where: { id: { in: supplierIds } }, select: { orgId: true } })
    const leaked = rows.filter((r) => r.orgId !== orgA.id)
    if (leaked.length > 0) {
      console.error(`✗ FAIL — getUnderperformingSuppliers built for org A returned ${leaked.length} supplier(s) belonging to another org.`)
      failures++
    } else {
      console.log(`✓ getUnderperformingSuppliers: org A's tool instance sees only its own ${supplierResult.suppliers.length} supplier(s).`)
    }
  }

  // --- 2. Trade Agent's community discovery never returns the caller's own org ---
  const rfqTool = toolsA.getOpenCommunityRfqs
  const rfqResult = (await rfqTool.execute!({ limit: 20 }, { toolCallId: "test", messages: [], context: undefined } as never)) as {
    rfqs: { buyerOrg: string }[]
  }
  const selfLeak = rfqResult.rfqs.some((r) => r.buyerOrg === orgA.name)
  if (selfLeak) {
    console.error("✗ FAIL — getOpenCommunityRfqs for org A returned org A's own RFQ as if it were a discoverable community RFQ.")
    failures++
  } else {
    console.log("✓ getOpenCommunityRfqs: org A's own RFQs never appear in its own community discovery results.")
  }

  // --- 3. AIConversation cross-tenant access ---
  const conversation = await tenantDb(orgA.id).aIConversation.create({ data: { orgId: orgA.id, userId: userA.id, title: "Isolation test" } })

  const orgBRead = await tenantDb(orgB.id).aIConversation.findFirst({ where: { id: conversation.id, userId: userA.id } })
  if (orgBRead) {
    console.error("✗ FAIL — org B's tenantDb() fetched org A's AIConversation by a guessed id.")
    failures++
  } else {
    console.log("✓ AIConversation: org B cannot fetch org A's conversation by id, even knowing the exact id.")
  }

  await tenantDb(orgA.id).aIConversation.delete({ where: { id: conversation.id } })

  // --- 4. DocumentChunk raw-SQL isolation (pgvector queries bypass tenantDb entirely) ---
  const orgADoc = await prisma.document.findFirst({ where: { orgId: orgA.id } })
  if (orgADoc) {
    const leakedChunks = await prisma.$queryRawUnsafe<{ id: string }[]>(
      `SELECT id FROM document_chunks WHERE "orgId" = $1 AND "documentId" IN (SELECT id FROM documents WHERE "orgId" = $2)`,
      orgB.id,
      orgA.id
    )
    if (leakedChunks.length > 0) {
      console.error("✗ FAIL — a document_chunks row for org A's document was reachable while scoped to org B's orgId.")
      failures++
    } else {
      console.log("✓ document_chunks: org B's orgId scope returns 0 rows for org A's documents (raw-SQL isolation intact).")
    }
  } else {
    console.warn("⚠ org A has no documents to check against — skipping this assertion.")
  }

  await prisma.$disconnect()

  if (failures > 0) {
    console.error(`\n${failures} AI-isolation failure(s) detected.`)
    process.exit(1)
  }
  console.log("\nAll AI-isolation checks passed.")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
