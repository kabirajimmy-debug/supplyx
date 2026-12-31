import { randomBytes } from "crypto"
import { hashPassword } from "better-auth/crypto"
import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"
import { logAudit } from "@/lib/audit"
import { sendCarrierInviteEmail } from "@/lib/email"

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

function inviteIdentifier(userId: string) {
  return `carrier-invite:${userId}`
}

/**
 * Invites a person to log into the carrier portal for one specific Carrier
 * record. Creates the User row directly via Prisma (bypassing Better Auth's
 * signup API entirely, so its "auto-create a new org" hook in lib/auth.ts
 * never fires — this user is scoped to the *existing* orgId/carrierId, not
 * a fresh org). No password/Account exists yet; the invitee sets one
 * themselves via acceptCarrierInvite() using the emailed token.
 */
export async function inviteCarrierUser(orgId: string, invitedByUserId: string, carrierId: string, email: string, name: string) {
  const db = tenantDb(orgId)
  const carrier = await db.carrier.findUnique({ where: { id: carrierId } })
  if (!carrier) throw new Error("Carrier not found")

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) throw new Error("A user with this email already exists")

  const user = await prisma.user.create({
    data: { email, name, orgId, carrierId, status: "invited", emailVerified: true },
  })

  const token = randomBytes(32).toString("hex")
  await prisma.verification.create({
    data: { identifier: inviteIdentifier(user.id), value: token, expiresAt: new Date(Date.now() + INVITE_TTL_MS) },
  })

  const emailResult = await sendCarrierInviteEmail(email, { carrierName: carrier.name, inviteeName: name, userId: user.id, token })

  await logAudit({ orgId, userId: invitedByUserId, action: "invite_carrier_user", entityType: "Carrier", entityId: carrierId, after: { invitedUserId: user.id, email } })

  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/auth/carrier-invite?uid=${user.id}&token=${token}`
  return { user, inviteUrl, emailSent: emailResult !== null }
}

/** Validates the emailed invite token and sets the user's password, activating their carrier-portal account. */
export async function acceptCarrierInvite(userId: string, token: string, password: string) {
  const verification = await prisma.verification.findFirst({
    where: { identifier: inviteIdentifier(userId), value: token },
  })
  if (!verification || verification.expiresAt.getTime() < Date.now()) {
    throw new Error("This invite link is invalid or has expired")
  }

  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || !user.carrierId) throw new Error("Invite not found")
  if (user.status === "active") throw new Error("This invite has already been used")

  const passwordHash = await hashPassword(password)

  await prisma.$transaction([
    prisma.account.create({
      data: { userId: user.id, accountId: user.id, providerId: "credential", issuer: "local:credential", password: passwordHash },
    }),
    prisma.user.update({ where: { id: user.id }, data: { status: "active" } }),
    prisma.verification.delete({ where: { id: verification.id } }),
  ])

  return user
}


