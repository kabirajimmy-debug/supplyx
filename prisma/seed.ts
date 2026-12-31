import "dotenv/config"
import { PrismaPg } from "@prisma/adapter-pg"
import { hashPassword } from "better-auth/crypto"
import { PrismaClient } from "../generated/prisma/client"
import { SYSTEM_ROLES, SYSTEM_ROLE_PERMISSIONS, SYSTEM_ROLE_ORG_ADMIN } from "../lib/rbac"

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
const prisma = new PrismaClient({ adapter })

const DEMO_ORG_SLUG = "efficraft-industrial-supply"
const DEMO_ADMIN_EMAIL = "kalemaf876@gmail.com"
const DEMO_ADMIN_PASSWORD = "DevPass12345!"

const SECOND_DEMO_ORG_SLUG = "northwind-manufacturing"
const SECOND_DEMO_ADMIN_EMAIL = "admin@northwindmfg.example.com"
const SECOND_DEMO_ADMIN_PASSWORD = "DevPass12345!"

interface PlanSeed {
  key: string
  name: string
  description: string
  monthlyPrice: number
  annualPrice: number
  maxUsers: number
  maxWarehouses: number
  maxSuppliers: number
  maxProducts: number
  maxStorageGb: number
  supportLevel: string
  modules: string[]
  isDefault: boolean
}

const PLAN_SEEDS: PlanSeed[] = [
  {
    key: "starter",
    name: "Starter",
    description: "For small teams getting started with core sourcing and inventory.",
    monthlyPrice: 99,
    annualPrice: 990,
    maxUsers: 10,
    maxWarehouses: 2,
    maxSuppliers: 50,
    maxProducts: 500,
    maxStorageGb: 5,
    supportLevel: "email",
    modules: ["procurement", "suppliers", "products", "inventory", "warehouses", "reports"],
    isDefault: true,
  },
  {
    key: "professional",
    name: "Professional",
    description: "Adds logistics, customs and finance for growing operations.",
    monthlyPrice: 299,
    annualPrice: 2990,
    maxUsers: 50,
    maxWarehouses: 10,
    maxSuppliers: 250,
    maxProducts: 5000,
    maxStorageGb: 50,
    supportLevel: "priority",
    modules: ["procurement", "suppliers", "products", "inventory", "warehouses", "logistics", "customs", "documents", "finance", "reports", "advisor"],
    isDefault: false,
  },
  {
    key: "enterprise",
    name: "Enterprise",
    description: "Full platform access, including manufacturing, maintenance and quality.",
    monthlyPrice: 799,
    annualPrice: 7990,
    maxUsers: 500,
    maxWarehouses: 100,
    maxSuppliers: 5000,
    maxProducts: 100000,
    maxStorageGb: 500,
    supportLevel: "dedicated",
    modules: [
      "procurement", "suppliers", "products", "inventory", "warehouses", "manufacturing", "maintenance", "quality",
      "logistics", "customs", "documents", "finance", "risk", "contracts", "reports", "advisor",
    ],
    isDefault: false,
  },
]

async function seedSubscriptionPlans() {
  const plansByKey: Record<string, { id: string }> = {}
  for (const plan of PLAN_SEEDS) {
    const row = await prisma.subscriptionPlan.upsert({
      where: { key: plan.key },
      update: {},
      create: plan,
    })
    plansByKey[plan.key] = row
    console.log(`Seeded subscription plan: ${plan.name}`)
  }
  return plansByKey
}

async function seedSystemRoles() {
  for (const name of SYSTEM_ROLES) {
    const permissions = SYSTEM_ROLE_PERMISSIONS[name] ?? []
    const existing = await prisma.role.findFirst({ where: { orgId: null, name } })
    if (existing) {
      await prisma.role.update({ where: { id: existing.id }, data: { permissions, isSystem: true } })
    } else {
      await prisma.role.create({ data: { name, orgId: null, isSystem: true, permissions } })
    }
    console.log(`Seeded system role: ${name}`)
  }
}

interface SupplierSeed {
  name: string
  country: string
  incoterms: string
  currency: string
}

const COMPANY_SUFFIX: Record<string, string> = {
  Uganda: "Ltd",
  Kenya: "Ltd",
  Tanzania: "Ltd",
  China: "Co., Ltd",
  India: "Pvt. Ltd",
  UAE: "FZE",
  Germany: "GmbH",
  UK: "Ltd",
  US: "Inc",
}

const COMPANY_STEMS: Record<string, string[]> = {
  Uganda: ["Kampala Steel Works", "Nile Industrial Supplies", "Buganda Fasteners", "Victoria Metals"],
  Kenya: ["Nairobi Hardware Traders", "Mombasa Packaging Co", "Rift Valley Components", "Savanna Industrial Parts"],
  Tanzania: ["Dar Machinery Supply", "Serengeti Textiles", "Kilimanjaro Fabrication", "Zanzibar Trading Co"],
  China: ["Shenzhen Precision Components", "Guangzhou Electronics", "Ningbo Fastener Manufacturing", "Yiwu Packaging Solutions"],
  India: ["Mumbai Steel Traders", "Chennai Precision Tools", "Pune Industrial Components", "Delhi Machinery Exports"],
  UAE: ["Dubai Global Trading", "Sharjah Industrial Supplies", "Abu Dhabi Metals", "Jebel Ali Logistics Supply"],
  Germany: ["Bayern Präzisionstechnik", "Ruhrtal Maschinenbau", "Hamburg Industrieteile", "Stuttgart Automation Parts"],
  UK: ["Manchester Fasteners", "Birmingham Steel Supply", "Leeds Industrial Components", "Bristol Packaging Ltd"],
  US: ["Ohio Valley Machining", "Texas Industrial Supply", "Great Lakes Fasteners", "Carolina Components Corp"],
}

const INCOTERMS = ["FOB", "CIF", "EXW", "DDP", "FCA"]

function buildSuppliers(): SupplierSeed[] {
  const suppliers: SupplierSeed[] = []
  const currencyByCountry: Record<string, string> = {
    Uganda: "UGX",
    Kenya: "KES",
    Tanzania: "TZS",
    China: "USD",
    India: "USD",
    UAE: "AED",
    Germany: "EUR",
    UK: "GBP",
    US: "USD",
  }

  for (const [country, stems] of Object.entries(COMPANY_STEMS)) {
    for (const stem of stems) {
      suppliers.push({
        name: `${stem} ${COMPANY_SUFFIX[country]}`,
        country,
        incoterms: INCOTERMS[suppliers.length % INCOTERMS.length],
        currency: currencyByCountry[country],
      })
    }
  }
  return suppliers
}

const PRODUCT_CATEGORIES = [
  "Fasteners & Hardware",
  "Packaging Materials",
  "Electrical Components",
  "Raw Metals",
  "Machinery Parts",
  "Safety Equipment",
  "Textiles & Fabrics",
  "Plastics & Polymers",
]

const PRODUCT_TEMPLATES: Record<string, { names: string[]; uom: string; hsCode: string }> = {
  "Fasteners & Hardware": {
    names: ["Hex Bolt M8x40", "Stainless Steel Washer", "Carriage Bolt 1/2in", "Self-Tapping Screw #8", "Lock Nut M10", "Threaded Rod 1m", "Anchor Bolt M12", "Wing Nut M6"],
    uom: "PCS",
    hsCode: "7318.15",
  },
  "Packaging Materials": {
    names: ["Corrugated Carton 40x30x30", "Stretch Wrap Film", "Pallet Wrap Roll", "Bubble Wrap 1m", "Wooden Pallet Standard", "Poly Mailer Bag", "Foam Packaging Insert", "Strapping Band 20mm"],
    uom: "EA",
    hsCode: "4819.10",
  },
  "Electrical Components": {
    names: ["Circuit Breaker 20A", "Cable Gland M20", "Terminal Block 4-Way", "LED Panel Light 40W", "Relay 12V", "Power Contactor 32A", "Junction Box IP65", "Cable Tie 200mm"],
    uom: "PCS",
    hsCode: "8536.50",
  },
  "Raw Metals": {
    names: ["Mild Steel Sheet 2mm", "Aluminium Coil 1050", "Stainless Steel Bar 316", "Copper Wire 2.5mm", "Galvanized Pipe 50mm", "Steel Angle Bar 40x40", "Brass Rod 10mm", "Zinc Ingot"],
    uom: "KG",
    hsCode: "7208.10",
  },
  "Machinery Parts": {
    names: ["Ball Bearing 6205", "Timing Belt B-Section", "Hydraulic Seal Kit", "Gearbox Coupling", "Pneumatic Cylinder 50mm", "V-Belt A-Section", "Roller Chain 08B", "Shaft Coupling Flexible"],
    uom: "PCS",
    hsCode: "8483.30",
  },
  "Safety Equipment": {
    names: ["Safety Helmet Class E", "Hi-Vis Vest", "Safety Goggles Clear", "Cut-Resistant Gloves", "Steel Toe Boots", "Ear Protection Muffs", "Respirator Mask N95", "Fall Arrest Harness"],
    uom: "EA",
    hsCode: "6506.10",
  },
  "Textiles & Fabrics": {
    names: ["Cotton Canvas 10oz", "Polyester Webbing 25mm", "Nylon Rope 8mm", "Woven Polypropylene Sack", "Denim Fabric Roll", "Non-Woven Geotextile", "Nylon Mesh Netting", "Technical Fleece Fabric"],
    uom: "M",
    hsCode: "5407.61",
  },
  "Plastics & Polymers": {
    names: ["HDPE Granules", "PVC Pipe 110mm", "Polypropylene Sheet 3mm", "ABS Resin Pellets", "PET Preform 28mm", "Silicone Gasket Sheet", "Nylon 66 Rod", "Polyethylene Film Roll"],
    uom: "KG",
    hsCode: "3901.20",
  },
}

async function seedDemoOrgData() {
  const org = await prisma.organization.upsert({
    where: { slug: DEMO_ORG_SLUG },
    update: {},
    create: {
      name: "Efficraft Industrial Supply Ltd",
      slug: DEMO_ORG_SLUG,
      country: "Uganda",
      currency: "USD",
    },
  })
  console.log(`Org: ${org.name} (${org.id})`)

  const orgAdminRole = await prisma.role.findFirst({ where: { isSystem: true, name: SYSTEM_ROLE_ORG_ADMIN, orgId: null } })
  if (!orgAdminRole) throw new Error("System roles not seeded yet")

  const existingAdmin = await prisma.user.findUnique({ where: { email: DEMO_ADMIN_EMAIL } })
  if (!existingAdmin) {
    const passwordHash = await hashPassword(DEMO_ADMIN_PASSWORD)
    const admin = await prisma.user.create({
      data: {
        name: "Efficraft Admin",
        email: DEMO_ADMIN_EMAIL,
        emailVerified: true,
        orgId: org.id,
        roleId: orgAdminRole.id,
        status: "active",
      },
    })
    await prisma.account.create({
      data: {
        userId: admin.id,
        accountId: admin.id,
        providerId: "credential",
        issuer: "local:credential",
        password: passwordHash,
      },
    })
    console.log(`Demo admin login: ${DEMO_ADMIN_EMAIL} / ${DEMO_ADMIN_PASSWORD}`)
  } else {
    console.log(`Demo admin already exists: ${DEMO_ADMIN_EMAIL}`)
  }

  // Categories
  const categoryIds: Record<string, string> = {}
  for (const name of PRODUCT_CATEGORIES) {
    const category = await prisma.productCategory.upsert({
      where: { orgId_name: { orgId: org.id, name } },
      update: {},
      create: { orgId: org.id, name },
    })
    categoryIds[name] = category.id
  }
  console.log(`Seeded ${PRODUCT_CATEGORIES.length} product categories`)

  // Suppliers
  const suppliers = buildSuppliers()
  const supplierIds: string[] = []
  for (const [i, s] of suppliers.entries()) {
    const supplier = await prisma.supplier.upsert({
      where: { orgId_name: { orgId: org.id, name: s.name } },
      update: {},
      create: {
        orgId: org.id,
        name: s.name,
        country: s.country,
        status: i % 5 === 0 ? "APPLICATION" : i % 7 === 0 ? "VERIFICATION" : "ACTIVE",
        incoterms: s.incoterms,
        currency: s.currency,
        moq: (i % 6) * 50 + 50,
        leadTimeDays: (i % 8) * 5 + 7,
        qualityScore: 60 + (i % 35),
        deliveryScore: 55 + (i % 40),
        riskScore: 20 + (i % 50),
        contacts: {
          create: [
            {
              name: `${s.name.split(" ")[0]} Sourcing Desk`,
              title: "Sales Manager",
              email: `sales@${s.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example.com`,
              isPrimary: true,
            },
          ],
        },
      },
    })
    supplierIds.push(supplier.id)
  }
  console.log(`Seeded ${suppliers.length} suppliers`)

  // Products
  let productCount = 0
  let supplierCursor = 0
  for (const [category, template] of Object.entries(PRODUCT_TEMPLATES)) {
    for (const [i, name] of template.names.entries()) {
      const sku = `${category.slice(0, 3).toUpperCase()}-${String(productCount + 1).padStart(4, "0")}`
      const supplierId = supplierIds[supplierCursor % supplierIds.length]
      supplierCursor++

      const safetyStock = 10 + i * 2
      const reorderPoint = safetyStock + 10

      await prisma.product.upsert({
        where: { orgId_sku: { orgId: org.id, sku } },
        update: { reorderPoint, safetyStock },
        create: {
          orgId: org.id,
          sku,
          name,
          status: "ACTIVE",
          categoryId: categoryIds[category],
          uom: template.uom,
          hsCode: template.hsCode,
          countryOfOrigin: suppliers[supplierCursor % suppliers.length]?.country ?? "China",
          cost: 2 + i * 1.5,
          sellingPrice: (2 + i * 1.5) * 1.35,
          batchTracked: category === "Raw Metals" || category === "Plastics & Polymers",
          serialTracked: category === "Machinery Parts",
          reorderPoint,
          safetyStock,
          supplierId,
        },
      })
      productCount++
    }
  }
  console.log(`Seeded ${productCount} products`)
}

const NORTHWIND_SUPPLIERS = [
  { name: "Great Lakes Metal Fabricators Inc", country: "US" },
  { name: "Ontario Precision Casting Ltd", country: "Canada" },
  { name: "Michigan Tooling Supply Corp", country: "US" },
]

const NORTHWIND_PRODUCTS = [
  { sku: "NW-0001", name: "CNC Milled Bracket 6061", uom: "PCS", cost: 12.5 },
  { sku: "NW-0002", name: "Stamped Steel Enclosure", uom: "PCS", cost: 34.0 },
  { sku: "NW-0003", name: "Precision Ground Shaft 25mm", uom: "PCS", cost: 21.75 },
]

/**
 * A second, genuinely isolated tenant — exists specifically so
 * scripts/test-tenant-isolation.ts has two real orgs with overlapping-shape
 * data to assert cross-tenant access is actually blocked. Deliberately
 * assigned the Starter plan (a narrow module set) so entitlement gating has
 * something real to test too — unlike the original Efficraft demo org, which
 * is left with no plan assigned (unrestricted) to avoid changing the access
 * behavior of an already-existing, already-used account.
 */
async function seedSecondDemoOrg(plansByKey: Record<string, { id: string }>) {
  const org = await prisma.organization.upsert({
    where: { slug: SECOND_DEMO_ORG_SLUG },
    update: {},
    create: {
      name: "Northwind Manufacturing Ltd",
      slug: SECOND_DEMO_ORG_SLUG,
      country: "US",
      currency: "USD",
      status: "ACTIVE",
      subscriptionPlanId: plansByKey.starter?.id,
    },
  })
  console.log(`Org: ${org.name} (${org.id})`)

  const orgAdminRole = await prisma.role.findFirst({ where: { isSystem: true, name: SYSTEM_ROLE_ORG_ADMIN, orgId: null } })
  if (!orgAdminRole) throw new Error("System roles not seeded yet")

  const existingAdmin = await prisma.user.findUnique({ where: { email: SECOND_DEMO_ADMIN_EMAIL } })
  if (!existingAdmin) {
    const passwordHash = await hashPassword(SECOND_DEMO_ADMIN_PASSWORD)
    const admin = await prisma.user.create({
      data: {
        name: "Northwind Admin",
        email: SECOND_DEMO_ADMIN_EMAIL,
        emailVerified: true,
        orgId: org.id,
        roleId: orgAdminRole.id,
        status: "active",
      },
    })
    await prisma.account.create({
      data: { userId: admin.id, accountId: admin.id, providerId: "credential", issuer: "local:credential", password: passwordHash },
    })
    console.log(`Demo admin login: ${SECOND_DEMO_ADMIN_EMAIL} / ${SECOND_DEMO_ADMIN_PASSWORD}`)
  } else {
    console.log(`Demo admin already exists: ${SECOND_DEMO_ADMIN_EMAIL}`)
  }

  const northwindSupplierIds: string[] = []
  for (const s of NORTHWIND_SUPPLIERS) {
    const supplier = await prisma.supplier.upsert({
      where: { orgId_name: { orgId: org.id, name: s.name } },
      update: {},
      create: { orgId: org.id, name: s.name, country: s.country, status: "ACTIVE", currency: "USD" },
    })
    northwindSupplierIds.push(supplier.id)
  }
  console.log(`Seeded ${NORTHWIND_SUPPLIERS.length} suppliers for ${org.name}`)

  const precisionCategory = await prisma.productCategory.upsert({
    where: { orgId_name: { orgId: org.id, name: "Precision Components" } },
    update: {},
    create: { orgId: org.id, name: "Precision Components" },
  })

  for (const [i, p] of NORTHWIND_PRODUCTS.entries()) {
    await prisma.product.upsert({
      where: { orgId_sku: { orgId: org.id, sku: p.sku } },
      update: { supplierId: northwindSupplierIds[i % northwindSupplierIds.length], categoryId: precisionCategory.id },
      create: {
        orgId: org.id,
        sku: p.sku,
        name: p.name,
        status: "ACTIVE",
        uom: p.uom,
        cost: p.cost,
        categoryId: precisionCategory.id,
        supplierId: northwindSupplierIds[i % northwindSupplierIds.length],
      },
    })
  }
  console.log(`Seeded ${NORTHWIND_PRODUCTS.length} products for ${org.name}`)
}

async function main() {
  await seedSystemRoles()
  const plansByKey = await seedSubscriptionPlans()
  await seedDemoOrgData()
  await seedSecondDemoOrg(plansByKey)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
