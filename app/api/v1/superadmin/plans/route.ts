import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"
import { MODULE_KEYS } from "@/lib/modules"

export const GET = withSuperAdminApiErrors(async () => {
  await requireSuperAdminSession()
  const plans = await prisma.subscriptionPlan.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { organizations: true } } },
  })
  return NextResponse.json({ plans })
})

const moduleKeySchema = z.enum(MODULE_KEYS)

const planSchema = z.object({
  key: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  monthlyPrice: z.number().nonnegative().optional(),
  annualPrice: z.number().nonnegative().optional(),
  maxUsers: z.number().int().positive().optional(),
  maxWarehouses: z.number().int().positive().optional(),
  maxSuppliers: z.number().int().positive().optional(),
  maxProducts: z.number().int().positive().optional(),
  maxStorageGb: z.number().int().positive().optional(),
  maxApiCallsPerMonth: z.number().int().positive().optional(),
  maxTransactionsPerMonth: z.number().int().positive().optional(),
  supportLevel: z.string().optional(),
  modules: z.array(moduleKeySchema),
  isActive: z.boolean().default(true),
  isDefault: z.boolean().default(false),
})

export const POST = withSuperAdminApiErrors(async (request: NextRequest) => {
  await requireSuperAdminSession()
  const input = planSchema.parse(await request.json())

  if (input.isDefault) {
    await prisma.subscriptionPlan.updateMany({ where: { isDefault: true }, data: { isDefault: false } })
  }

  const plan = await prisma.subscriptionPlan.create({ data: input })
  return NextResponse.json({ plan })
})
