/**
 * Removes a user's organisation membership (orgId + roleId set to null),
 * leaving any Super Admin flag untouched. Use this to turn a hybrid
 * Org Admin + Super Admin account into a platform-only Super Admin. Run:
 *
 *   pnpm exec tsx scripts/detach-user-org.ts you@example.com
 *
 * The organisation itself and all its data are left completely untouched —
 * only this one user's membership row is cleared. If the org has no other
 * users afterward, provision/invite a new Org Admin for it from
 * /superadmin/organizations/[id] when needed.
 */
import { config } from "dotenv"

async function main() {
  config({ path: ".env" })
  config({ path: ".env.local", override: true })

  const email = process.argv[2]
  if (!email) {
    console.error("Usage: pnpm exec tsx scripts/detach-user-org.ts <email>")
    process.exit(1)
  }

  const { PrismaPg } = await import("@prisma/adapter-pg")
  const { PrismaClient } = await import("@/generated/prisma/client")
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
  const prisma = new PrismaClient({ adapter })

  const user = await prisma.user.findUnique({ where: { email }, include: { org: true, role: true } })
  if (!user) {
    console.error(`No user found with email "${email}".`)
    process.exit(1)
  }

  if (!user.orgId) {
    console.log(`${email} already has no organisation membership.`)
  } else {
    console.log(`Detaching ${email} from "${user.org?.name}" (was "${user.role?.name}").`)
    await prisma.user.update({ where: { id: user.id }, data: { orgId: null, roleId: null } })
    console.log(`Done. ${email} is now ${user.isSuperAdmin ? "a platform-only Super Admin" : "org-less (no Super Admin flag set!)"}.`)
  }

  await prisma.$disconnect()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
