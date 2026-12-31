/**
 * One-time bootstrap: grants platform-wide Super Admin access to a given
 * user by email. There's no self-service way to become a Super Admin (by
 * design — it's the platform-operator role, not something an org can grant
 * itself), so the very first Super Admin has to be set this way. Run:
 *
 *   pnpm exec tsx scripts/promote-super-admin.ts you@example.com
 *
 * Deliberately not part of prisma/seed.ts: seed data must stay demo-safe and
 * re-runnable against a shared dev database; promoting a real account is a
 * one-off, explicit action a human takes once.
 */
import { config } from "dotenv"

async function main() {
  config({ path: ".env" })
  config({ path: ".env.local", override: true })

  const email = process.argv[2]
  if (!email) {
    console.error("Usage: pnpm exec tsx scripts/promote-super-admin.ts <email>")
    process.exit(1)
  }

  // Constructed directly (not via lib/prisma.ts's shared singleton) so this
  // script's own dotenv config() calls above are guaranteed to run first —
  // importing the shared module can race with ESM import hoisting and read
  // DATABASE_URL before it's loaded.
  const { PrismaPg } = await import("@prisma/adapter-pg")
  const { PrismaClient } = await import("@/generated/prisma/client")
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })
  const prisma = new PrismaClient({ adapter })

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) {
    console.error(`No user found with email "${email}". They must sign up first.`)
    process.exit(1)
  }

  if (user.isSuperAdmin) {
    console.log(`${email} is already a Super Admin.`)
  } else {
    await prisma.user.update({ where: { id: user.id }, data: { isSuperAdmin: true } })
    console.log(`${email} is now a Super Admin. They can sign in at /superadmin with their existing password.`)
  }

  await prisma.$disconnect()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
