import { randomBytes } from "crypto"
import { hashPassword } from "better-auth/crypto"
import { tenantDb } from "@/lib/tenant-db"
import { prisma } from "@/lib/prisma"
import { logAudit } from "@/lib/audit"
import { sendOrgInviteEmail } from "@/lib/email"
import { SYSTEM_ROLE_ORG_ADMIN } from "@/lib/rbac"
import { trialStart } from "@/lib/trial"

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

function inviteIdentifier(userId: string) {
  return `org-invite:${userId}`
}

/** GSC-TNT-000001-style display code — derived from the row's own sequential tenantSeq, never stored redundantly. */
export function tenantCode(tenantSeq: number) {
  return `GSC-TNT-${String(tenantSeq).padStart(6, "0")}`
}

function slugify(input: string) {
  return input.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "org"
}

async function uniqueOrgSlug(base: string) {
  const slug = slugify(base)
  let candidate = slug
  let suffix = 1
  while (await prisma.organization.findUnique({ where: { slug: candidate } })) {
    candidate = `${slug}-${suffix++}`
  }
  return candidate
}

/**
 * Invites a person to join an *existing* org with a given role. Creates the
 * User row directly via Prisma (bypassing Better Auth's signup API, so its
 * "auto-create a new org" hook in lib/auth.ts never fires) — same shape as
 * lib/carrier-invite.ts's inviteCarrierUser, minus the carrierId scoping.
 */
export async function inviteOrgUser(orgId: string, invitedByUserId: string, roleId: string, email: string, name: string) {
  const db = tenantDb(orgId)
  const org = await db.organization.findUnique({ where: { id: orgId } })
  if (!org) throw new Error("Organization not found")
  const role = await db.role.findUnique({ where: { id: roleId } })
  if (!role) throw new Error("Role not found")

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) throw new Error("A user with this email already exists")

  const user = await prisma.user.create({
    data: { email, name, orgId, roleId, status: "invited", emailVerified: true },
  })

  const token = randomBytes(32).toString("hex")
  await prisma.verification.create({
    data: { identifier: inviteIdentifier(user.id), value: token, expiresAt: new Date(Date.now() + INVITE_TTL_MS) },
  })

  const emailResult = await sendOrgInviteEmail(email, { orgName: org.name, inviteeName: name, roleName: role.name, userId: user.id, token })

  await logAudit({ orgId, userId: invitedByUserId, action: "invite_user", entityType: "User", entityId: user.id, after: { email, roleId } })

  const inviteUrl = `${process.env.NEXT_PUBLIC_APP_URL}/auth/org-invite?uid=${user.id}&token=${token}`
  return { user, inviteUrl, emailSent: emailResult !== null }
}

/** Validates the emailed invite token and sets the user's password, activating their account. */
export async function acceptOrgInvite(userId: string, token: string, password: string) {
  const verification = await prisma.verification.findFirst({ where: { identifier: inviteIdentifier(userId), value: token } })
  if (!verification || verification.expiresAt.getTime() < Date.now()) {
    throw new Error("This invite link is invalid or has expired")
  }

  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || !user.orgId) throw new Error("Invite not found")
  if (user.status === "active") throw new Error("This invite has already been used")

  const passwordHash = await hashPassword(password)

  await prisma.$transaction([
    prisma.account.create({
      data: { userId: user.id, accountId: user.id, providerId: "credential", issuer: "local:credential", password: passwordHash },
    }),
    prisma.user.update({ where: { id: user.id }, data: { status: "active", emailVerified: true } }),
    prisma.verification.delete({ where: { id: verification.id } }),
  ])

  return user
}

export interface CreateOrganizationInput {
  name: string
  country?: string
  address?: string
  phone?: string
  email?: string
  taxId?: string
  currency?: string
  status: "ACTIVE" | "TRIAL"
  subscriptionPlanId?: string
  adminName: string
  adminEmail: string
}

/**
 * Super-Admin-initiated provisioning: creating an org this way is itself the
 * approval (self-serve signup starts a 2-day trial instead — see
 * lib/auth.ts's databaseHooks). Creates the org, its first Org Admin (via
 * inviteOrgUser), and audits both.
 */
export async function createOrganization(input: CreateOrganizationInput, createdByUserId: string) {
  const orgAdminRole = await prisma.role.findFirst({ where: { isSystem: true, name: SYSTEM_ROLE_ORG_ADMIN, orgId: null } })
  if (!orgAdminRole) throw new Error(`Seeded system role "${SYSTEM_ROLE_ORG_ADMIN}" not found — run \`pnpm db:seed\` first.`)

  const org = await prisma.organization.create({
    data: {
      name: input.name,
      slug: await uniqueOrgSlug(input.name),
      country: input.country,
      address: input.address,
      phone: input.phone,
      email: input.email,
      taxId: input.taxId,
      currency: input.currency ?? "USD",
      // A trial created here lasts the same 2 days as a self-serve one.
      ...(input.status === "TRIAL" ? trialStart() : { status: input.status }),
      subscriptionPlanId: input.subscriptionPlanId,
    },
  })

  await logAudit({ orgId: org.id, userId: createdByUserId, action: "provision_organization", entityType: "Organization", entityId: org.id, after: { name: org.name, status: org.status, subscriptionPlanId: org.subscriptionPlanId } })

  const invite = await inviteOrgUser(org.id, createdByUserId, orgAdminRole.id, input.adminEmail, input.adminName)

  return { org, ...invite }
}
