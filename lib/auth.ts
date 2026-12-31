import { betterAuth } from "better-auth"
import { emailOTP } from "better-auth/plugins"
import { genericOAuth } from "better-auth/plugins/generic-oauth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { nextCookies } from "better-auth/next-js"
import { prisma } from "@/lib/prisma"
import { sendResetPasswordEmail, sendVerificationEmail } from "@/lib/email"
import { SYSTEM_ROLE_ORG_ADMIN } from "@/lib/rbac"
import { OPSVISION_PROVIDER, opsvisionApiUrl, opsvisionConfigured, opsvisionUrl } from "@/lib/opsvision-config"

function slugify(input: string) {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "org"
  )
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

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  // Explicit rather than relying on Better Auth's implicit "enabled in
  // production only" default — made explicit here so it's auditable and
  // actually exercised in dev/testing, not just assumed to work once
  // deployed. Base limit covers general auth-API traffic (session checks,
  // etc.); Better Auth additionally applies its own tighter built-in rules
  // to sign-in/sign-up/change-password/change-email (3 requests/10s) and
  // password-reset/verification-email sends (3 requests/60s) on top of this.
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url }) => {
      await sendResetPasswordEmail(user.email, url)
    },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },
  user: {
    additionalFields: {
      orgId: { type: "string", required: false, input: false },
      roleId: { type: "string", required: false, input: false },
      status: { type: "string", required: false, defaultValue: "active", input: false },
    },
  },
  session: {
    // Signed short-lived cookie copy of the session, so auth.api.getSession()
    // doesn't cost a database round trip (~300-500 ms to Neon) on every
    // single page and API request. Trade-off: a revoked session stays usable
    // for at most maxAge seconds.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
    additionalFields: {
      activeOrgId: { type: "string", required: false, input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user, ctx) => {
          // People who arrive through OPSVision join their OPSVision company's organization
          // instead (set up by app/sso/opsvision/route.ts), so no personal org for them.
          if (ctx?.params?.id === OPSVISION_PROVIDER) return

          // Organization-per-tenant: every user who signs up outside of an
          // invitation flow becomes the Org Admin of a brand-new org. This
          // runs against the unscoped `prisma` client (not tenantDb) because
          // the organization doesn't exist yet at this point.
          const orgAdminRole = await prisma.role.findFirst({
            where: { isSystem: true, name: SYSTEM_ROLE_ORG_ADMIN, orgId: null },
          })
          if (!orgAdminRole) {
            throw new Error(`Seeded system role "${SYSTEM_ROLE_ORG_ADMIN}" not found — run \`pnpm db:seed\` first.`)
          }

          // Self-serve orgs land PENDING with no module access until a Super
          // Admin approves them (lib/entitlements.ts's resolveOrgAccessState) —
          // a real behavior change from instant full access, per the SaaS
          // provisioning model. They're still assigned the platform's default
          // plan immediately so entitlements exist the moment they're approved.
          const defaultPlan = await prisma.subscriptionPlan.findFirst({ where: { isDefault: true, isActive: true } })

          const org = await prisma.organization.create({
            data: {
              name: `${user.name ?? user.email.split("@")[0]}'s Organization`,
              slug: await uniqueOrgSlug(user.name ?? user.email.split("@")[0]),
              status: "PENDING",
              subscriptionPlanId: defaultPlan?.id,
            },
          })

          await prisma.user.update({
            where: { id: user.id },
            data: { orgId: org.id, roleId: orgAdminRole.id },
          })
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const user = await prisma.user.findUnique({ where: { id: session.userId } })
          return { data: { ...session, activeOrgId: user?.orgId ?? null } }
        },
      },
    },
  },
  plugins: [
    emailOTP({
      // Both email-verification and forget-password flows in this app use a
      // 6-digit code (see components/auth/verify-email.tsx and
      // reset-password.tsx), so both send the same OTP-code email template.
      sendVerificationOTP: async ({ email, otp }) => {
        await sendVerificationEmail(email, otp)
      },
    }),
    // Sign-in through OPSVision (ops-vision.com), where companies pay for SupplyX. Off until configured.
    ...(opsvisionConfigured
      ? [
          genericOAuth({
            config: [
              {
                providerId: OPSVISION_PROVIDER,
                name: "OPSVision",
                // Fixed endpoints, no discovery: a failed discovery fetch would drop the provider.
                authorizationUrl: `${opsvisionUrl}/api/auth/oauth2/authorize`,
                tokenUrl: `${opsvisionApiUrl}/api/auth/oauth2/token`,
                userInfoUrl: `${opsvisionApiUrl}/api/auth/oauth2/userinfo`,
                authentication: "basic",
                accountSubject: ({ profile }) => String(profile.sub ?? profile.id ?? ""),
                clientId: process.env.OPSVISION_CLIENT_ID!,
                clientSecret: process.env.OPSVISION_CLIENT_SECRET!,
                scopes: ["openid", "profile", "email", "offline_access"],
                pkce: true,
              },
            ],
          }),
        ]
      : []),
    // nextCookies() must be the last plugin — it patches cookie handling for
    // Next.js server actions/route handlers based on the plugins before it.
    nextCookies(),
  ],
})
