/**
 * Trading Community cross-tenant authorization tests, mirroring
 * test-tenant-isolation.ts's structure. Asserts:
 *  1. communityDb() (lib/community-db.ts) surfaces a COMMUNITY-visible
 *     MarketplaceListing/TradingProfile from org A to org B, but never a
 *     PRIVATE one.
 *  2. requireTradeParticipant() (lib/trades.ts) allows the two real
 *     participants of a Trade and refuses a third, unrelated org.
 *
 * Run: pnpm exec tsx scripts/test-trade-isolation.ts
 * Exits non-zero on any failure so it can be wired into CI later.
 */
import { config } from "dotenv"

const ORG_A_SLUG = "efficraft-industrial-supply"
const ORG_B_SLUG = "northwind-manufacturing"

async function main() {
  config({ path: ".env" })
  config({ path: ".env.local", override: true })

  // Dynamic imports deferred until after dotenv loads DATABASE_URL — see
  // test-tenant-isolation.ts for why this matters (ESM static-import hoisting).
  const { tenantDb } = await import("@/lib/tenant-db")
  const { prisma } = await import("@/lib/prisma")
  const { searchTradingProfiles, searchMarketplaceListings } = await import("@/lib/community-db")
  const { requireTradeParticipant } = await import("@/lib/trades")

  const orgA = await prisma.organization.findUnique({ where: { slug: ORG_A_SLUG } })
  const orgB = await prisma.organization.findUnique({ where: { slug: ORG_B_SLUG } })
  if (!orgA || !orgB) {
    console.error("Both demo orgs must exist first — run `pnpm db:seed`.")
    process.exit(1)
  }
  console.log(`Org A: ${orgA.name} (${orgA.id})`)
  console.log(`Org B: ${orgB.name} (${orgB.id})`)

  let failures = 0
  const dbA = tenantDb(orgA.id)

  // --- 1. TradingProfile visibility ---
  await dbA.tradingProfile.upsert({
    where: { orgId: orgA.id },
    create: {
      orgId: orgA.id,
      displayName: "Isolation Test Co (published)",
      companyType: "supplier",
      countriesServed: ["Testland"],
      tradeCapabilities: ["testing"],
      certifications: [],
      isPublished: true,
    },
    update: { isPublished: true, displayName: "Isolation Test Co (published)" },
  })

  const publishedVisible = await searchTradingProfiles({ excludeOrgId: orgB.id, q: "Isolation Test Co" })
  if (publishedVisible.some((p) => p.orgId === orgA.id)) {
    console.log("✓ TradingProfile: a published profile from org A is visible via communityDb().")
  } else {
    console.error("✗ FAIL — a published TradingProfile from org A was not returned by searchTradingProfiles().")
    failures++
  }

  await dbA.tradingProfile.update({ where: { orgId: orgA.id }, data: { isPublished: false } })
  const unpublishedHidden = await searchTradingProfiles({ excludeOrgId: orgB.id, q: "Isolation Test Co" })
  if (unpublishedHidden.some((p) => p.orgId === orgA.id)) {
    console.error("✗ FAIL — an unpublished TradingProfile from org A leaked through searchTradingProfiles().")
    failures++
  } else {
    console.log("✓ TradingProfile: an unpublished profile from org A is invisible via communityDb().")
  }

  // --- 2. MarketplaceListing visibility ---
  const productA = await prisma.product.findFirst({ where: { orgId: orgA.id } })
  if (!productA) {
    console.warn("⚠ org A has no products — skipping MarketplaceListing checks. Re-run `pnpm db:seed`.")
  } else {
    const listing = await dbA.marketplaceListing.upsert({
      where: { orgId_productId: { orgId: orgA.id, productId: productA.id } },
      create: { orgId: orgA.id, productId: productA.id, visibility: "COMMUNITY", publishedAt: new Date() },
      update: { visibility: "COMMUNITY", publishedAt: new Date() },
    })

    const communityVisible = await searchMarketplaceListings({ excludeOrgId: orgB.id })
    if (communityVisible.some((l) => l.id === listing.id)) {
      console.log("✓ MarketplaceListing: a COMMUNITY-visibility listing from org A is visible via communityDb().")
    } else {
      console.error("✗ FAIL — a COMMUNITY-visibility MarketplaceListing from org A was not returned by searchMarketplaceListings().")
      failures++
    }

    await dbA.marketplaceListing.update({ where: { id: listing.id }, data: { visibility: "PRIVATE" } })
    const privateHidden = await searchMarketplaceListings({ excludeOrgId: orgB.id })
    if (privateHidden.some((l) => l.id === listing.id)) {
      console.error("✗ FAIL — a PRIVATE MarketplaceListing from org A leaked through searchMarketplaceListings().")
      failures++
    } else {
      console.log("✓ MarketplaceListing: a PRIVATE listing from org A is invisible via communityDb().")
    }

    await dbA.marketplaceListing.delete({ where: { id: listing.id } })
  }

  // --- 3. Trade participant authorization ---
  const trade = await prisma.trade.create({
    data: { buyerOrgId: orgA.id, sellerOrgId: orgB.id, status: "RFQ_OPEN" },
  })

  try {
    const { counterpartRole } = await requireTradeParticipant(trade.id, orgA.id)
    console.log(`✓ Trade: org A (the buyer) is authorized as "${counterpartRole}".`)
  } catch {
    console.error("✗ FAIL — org A, the actual buyer on this Trade, was refused by requireTradeParticipant().")
    failures++
  }

  try {
    const { counterpartRole } = await requireTradeParticipant(trade.id, orgB.id)
    console.log(`✓ Trade: org B (the seller) is authorized as "${counterpartRole}".`)
  } catch {
    console.error("✗ FAIL — org B, the actual seller on this Trade, was refused by requireTradeParticipant().")
    failures++
  }

  const thirdParty = await prisma.organization.findFirst({ where: { id: { notIn: [orgA.id, orgB.id] } } })
  if (thirdParty) {
    try {
      await requireTradeParticipant(trade.id, thirdParty.id)
      console.error(`✗ FAIL — org C (${thirdParty.name}), not a participant, was NOT refused by requireTradeParticipant().`)
      failures++
    } catch {
      console.log(`✓ Trade: org C (${thirdParty.name}), not a participant, is correctly refused by requireTradeParticipant().`)
    }
  } else {
    console.warn("⚠ no third org exists to test unauthorized access — skipping that check.")
  }

  await prisma.trade.delete({ where: { id: trade.id } })

  await prisma.$disconnect()

  if (failures > 0) {
    console.error(`\n${failures} trade-isolation failure(s) detected.`)
    process.exit(1)
  }
  console.log("\nAll trade-isolation checks passed.")
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
