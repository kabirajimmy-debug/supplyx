import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { prisma } from "@/lib/prisma"
import { requireSuperAdminSession, withSuperAdminApiErrors } from "@/lib/super-admin-auth"
import { MODULE_KEYS } from "@/lib/modules"

const moduleKeySchema = z.enum(MODULE_KEYS)

const planUpdateSchema = z.object({
  name: z.string().min(1).optional(),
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
  modules: z.array(moduleKeySchema).optional(),
  isActive: z.boolean().optional(),
  isDefault: z.boolean().optional(),
})

export const GET = withSuperAdminApiErrors(async (_request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  await requireSuperAdminSession()
  const { id } = await context.params
  const plan = await prisma.subscriptionPlan.findUnique({ where: { id } })
  if (!plan) return NextResponse.json({ error: "Plan not found" }, { status: 404 })
  return NextResponse.json({ plan })
})

export const PATCH = withSuperAdminApiErrors(async (request: NextRequest, context: { params: Promise<{ id: string }> }) => {
  await requireSuperAdminSession()
  const { id } = await context.params
  const input = planUpdateSchema.parse(await request.json())

  if (input.isDefault) {
    await prisma.subscriptionPlan.updateMany({ where: { isDefault: true, NOT: { id } }, data: { isDefault: false } })
  }

  const plan = await prisma.subscriptionPlan.update({ where: { id }, data: input })
  return NextResponse.json({ plan })
})
