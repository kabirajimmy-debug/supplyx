import type { NextRequest } from "next/server"
import { z } from "zod"

/**
 * Shared list conventions for the integration API: cursor pagination
 * (`limit`, `cursor`) and incremental sync (`updatedSince`).
 */

export const MAX_PAGE_SIZE = 200
export const DEFAULT_PAGE_SIZE = 50

const isoDate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Must be an ISO 8601 date-time, e.g. 2026-01-31T08:00:00Z")
  .transform((v) => new Date(v))

export const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  cursor: z.string().min(1).optional(),
  updatedSince: isoDate.optional(),
})

export const optionalIsoDate = isoDate.optional()

export function parseQuery<T extends z.ZodType>(request: NextRequest, schema: T): z.infer<T> {
  return schema.parse(Object.fromEntries(request.nextUrl.searchParams))
}

/** Prisma arguments for one page: fetch one extra row to know whether there is a next page. */
export function pageArgs(query: { limit: number; cursor?: string }) {
  return { take: query.limit + 1, ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}) }
}

/** `{ data, nextCursor }` — pass `nextCursor` back as `cursor` to get the following page; null means the end. */
export function page<T extends { id: string }>(rows: T[], limit: number) {
  const data = rows.slice(0, limit)
  return { data, nextCursor: rows.length > limit ? data[data.length - 1]!.id : null }
}

/** Prisma Decimal → number (or null), so JSON carries numbers rather than strings. */
export function num(value: { toString(): string } | number | null | undefined): number | null {
  if (value === null || value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}
