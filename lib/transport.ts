import { prisma } from "@/lib/prisma"
import { tenantDb } from "@/lib/tenant-db"
import { logAudit } from "@/lib/audit"
import { nextCarrierCode } from "@/lib/carriers"
import { sendTransportQuoteAcceptedEmail } from "@/lib/email"
import type { TransportJobInput, TransportQuoteInput, PublicTransportQuoteInput } from "@/lib/validations/transport"

/**
 * A known, expected business-rule failure (job not found, job no longer
 * open for quotes, etc.) — the only kind of error these functions should
 * turn into a clean 4xx JSON response. Any OTHER thrown error (a database
 * connection failure, an unexpected bug) must NOT be caught and remapped
 * by route handlers the way these were before; it needs to propagate to
 * withApiErrors()'s catch-all so it's logged and reported as a real 500,
 * not silently mislabeled as "Bad Request".
 */
export class TransportJobError extends Error {
  status: number
  constructor(message: string, status: 404 | 400 = 400) {
    super(message)
    this.status = status
  }
}

export async function nextTransportJobNumber(orgId: string) {
  const db = tenantDb(orgId)
  const count = await db.transportJob.count()
  return `TJ-${String(count + 1).padStart(5, "0")}`
}

export async function createTransportJob(orgId: string, userId: string, data: TransportJobInput) {
  const db = tenantDb(orgId)
  const job = await db.transportJob.create({
    data: {
      orgId,
      jobNumber: await nextTransportJobNumber(orgId),
      cargoDescription: data.cargoDescription,
      cargoCategory: data.cargoCategory || null,
      shipmentType: data.shipmentType || null,
      weightTonnes: data.weightTonnes,
      numberOfPackages: data.numberOfPackages,
      dimensions: data.dimensions || null,
      volumeCbm: data.volumeCbm,
      dangerousGoods: data.dangerousGoods ?? false,
      cargoValue: data.cargoValue,
      cargoValueCurrency: data.cargoValueCurrency || null,

      originLocation: data.originLocation,
      originCountry: data.originCountry || null,
      originCity: data.originCity || null,
      originArea: data.originArea || null,
      originAddress: data.originAddress || null,
      originContactName: data.originContactName || null,
      originContactPhone: data.originContactPhone || null,
      pickupDate: data.pickupDate ? new Date(data.pickupDate) : null,
      pickupWindow: data.pickupWindow || null,

      destLocation: data.destLocation,
      destCountry: data.destCountry || null,
      destCity: data.destCity || null,
      destArea: data.destArea || null,
      destAddress: data.destAddress || null,
      destContactName: data.destContactName || null,
      destContactPhone: data.destContactPhone || null,
      deliveryDate: data.deliveryDate ? new Date(data.deliveryDate) : null,
      deliveryWindow: data.deliveryWindow || null,

      vehicleType: data.vehicleType || null,
      vehicleCapacityTonnes: data.vehicleCapacityTonnes,
      numberOfVehiclesRequired: data.numberOfVehiclesRequired,
      refrigerationRequired: data.refrigerationRequired ?? false,
      temperatureRangeC: data.temperatureRangeC || null,
      liftGateRequired: data.liftGateRequired ?? false,
      craneRequired: data.craneRequired ?? false,
      specialHandlingRequired: data.specialHandlingRequired ?? false,
      escortRequired: data.escortRequired ?? false,
      insuranceRequired: data.insuranceRequired ?? false,

      pricingMode: data.pricingMode ?? "REQUEST_QUOTES",
      currency: data.currency ?? "USD",
      budgetAmount: data.budgetAmount,
      priceNegotiable: data.priceNegotiable ?? false,
      specialInstructions: data.specialInstructions || null,

      requiredByDate: data.requiredByDate ? new Date(data.requiredByDate) : null,
      shipmentId: data.shipmentId || null,
      status: "OPEN",
      createdById: userId,
    },
  })
  await logAudit({ orgId, userId, action: "create", entityType: "TransportJob", entityId: job.id, after: job })
  return job
}

/** Called from the carrier portal — carrierId and userId always come from the verified session, never client input. */
export async function submitTransportQuote(orgId: string, userId: string, carrierId: string, jobId: string, data: TransportQuoteInput) {
  const db = tenantDb(orgId)
  const job = await db.transportJob.findUnique({ where: { id: jobId } })
  if (!job) throw new TransportJobError("Transport job not found", 404)
  if (job.status !== "OPEN" && job.status !== "QUOTED") throw new TransportJobError("This job is no longer accepting quotes", 400)

  const quote = await db.transportQuote.upsert({
    where: { jobId_carrierId: { jobId, carrierId } },
    update: { price: data.price, currency: data.currency, etaDays: data.etaDays, notes: data.notes, status: "SUBMITTED" },
    create: { jobId, carrierId, price: data.price, currency: data.currency, etaDays: data.etaDays, notes: data.notes },
  })

  if (job.status === "OPEN") {
    await db.transportJob.update({ where: { id: jobId }, data: { status: "QUOTED" } })
  }

  await logAudit({ orgId, userId, action: "submit_quote", entityType: "TransportJob", entityId: jobId, after: { quoteId: quote.id, carrierId } })
  return quote
}

/** Books one quote, rejects the rest, marks the job BOOKED. */
export async function acceptTransportQuote(orgId: string, userId: string, jobId: string, quoteId: string) {
  const db = tenantDb(orgId)
  const job = await db.transportJob.findUnique({ where: { id: jobId } })
  if (!job) throw new TransportJobError("Transport job not found", 404)

  const quote = await db.transportQuote.findUnique({ where: { id: quoteId } })
  if (!quote || quote.jobId !== jobId) throw new TransportJobError("Quote not found for this job", 404)

  await db.$transaction([
    db.transportQuote.update({ where: { id: quoteId }, data: { status: "ACCEPTED" } }),
    db.transportQuote.updateMany({ where: { jobId, id: { not: quoteId } }, data: { status: "REJECTED" } }),
    db.transportJob.update({ where: { id: jobId }, data: { status: "BOOKED", bookedCarrierId: quote.carrierId } }),
  ])

  await logAudit({ orgId, userId, action: "accept_quote", entityType: "TransportJob", entityId: jobId, after: { quoteId, carrierId: quote.carrierId } })

  return db.transportJob.findUnique({ where: { id: jobId }, include: { quotes: true } })
}

/**
 * Whitelisted, public-safe view of a job for the shareable link — the
 * exact pickup/delivery address and contact details are deliberately
 * excluded here (only city/area are shown) since there's no transporter
 * identity system to gate a "post-shortlist" reveal behind; everything
 * else on the job is otherwise non-sensitive logistics info.
 */
export async function getPublicTransportJob(jobId: string) {
  const job = await prisma.transportJob.findUnique({
    where: { id: jobId },
    include: { org: { select: { name: true } } },
  })
  if (!job) return null

  return {
    id: job.id,
    jobNumber: job.jobNumber,
    postedBy: job.org.name,
    status: job.status,
    createdAt: job.createdAt,

    cargoDescription: job.cargoDescription,
    cargoCategory: job.cargoCategory,
    shipmentType: job.shipmentType,
    weightTonnes: job.weightTonnes,
    numberOfPackages: job.numberOfPackages,
    dimensions: job.dimensions,
    volumeCbm: job.volumeCbm,
    dangerousGoods: job.dangerousGoods,

    originCountry: job.originCountry,
    originCity: job.originCity ?? job.originLocation,
    originArea: job.originArea,
    pickupDate: job.pickupDate,
    pickupWindow: job.pickupWindow,

    destCountry: job.destCountry,
    destCity: job.destCity ?? job.destLocation,
    destArea: job.destArea,
    deliveryDate: job.deliveryDate,
    deliveryWindow: job.deliveryWindow,

    vehicleType: job.vehicleType,
    vehicleCapacityTonnes: job.vehicleCapacityTonnes,
    numberOfVehiclesRequired: job.numberOfVehiclesRequired,
    refrigerationRequired: job.refrigerationRequired,
    temperatureRangeC: job.temperatureRangeC,
    liftGateRequired: job.liftGateRequired,
    craneRequired: job.craneRequired,
    specialHandlingRequired: job.specialHandlingRequired,
    escortRequired: job.escortRequired,
    insuranceRequired: job.insuranceRequired,

    pricingMode: job.pricingMode,
    currency: job.currency,
    budgetAmount: job.pricingMode === "FIXED_PRICE" ? job.budgetAmount : null,
    priceNegotiable: job.priceNegotiable,
    specialInstructions: job.specialInstructions,
  }
}

/** No session — anyone with the link can submit a quote. Blocked once the job is no longer open for bids. */
export async function submitPublicTransportQuote(jobId: string, data: PublicTransportQuoteInput) {
  const job = await prisma.transportJob.findUnique({ where: { id: jobId } })
  if (!job) throw new TransportJobError("Transport job not found", 404)
  if (job.status !== "OPEN" && job.status !== "QUOTED") throw new TransportJobError("This job is no longer accepting quotes", 400)

  const quote = await prisma.transportJobPublicQuote.create({
    data: {
      jobId,
      companyName: data.companyName,
      contactName: data.contactName || null,
      contactPhone: data.contactPhone || null,
      contactEmail: data.contactEmail || null,
      vehicleType: data.vehicleType || null,
      price: data.price,
      currency: data.currency,
      etaDays: data.etaDays,
      notes: data.notes || null,
    },
  })

  if (job.status === "OPEN") {
    await prisma.transportJob.update({ where: { id: jobId }, data: { status: "QUOTED" } })
  }

  return quote
}

/**
 * Accepts a quote that came in through the public link. Since the
 * submitter usually isn't an existing Carrier record, this creates one
 * from the quote's self-reported company info (matched by name first, so
 * repeat quoters from the same company don't create duplicates) — the
 * same nextCarrierCode() sequence used for manually-added carriers.
 */
export async function acceptPublicTransportQuote(orgId: string, userId: string, jobId: string, quoteId: string) {
  const db = tenantDb(orgId)
  const job = await db.transportJob.findUnique({ where: { id: jobId } })
  if (!job) throw new TransportJobError("Transport job not found", 404)

  const quote = await db.transportJobPublicQuote.findFirst({ where: { id: quoteId, jobId } })
  if (!quote) throw new TransportJobError("Quote not found for this job", 404)

  let carrier = await db.carrier.findFirst({ where: { name: quote.companyName } })
  if (!carrier) {
    carrier = await db.carrier.create({
      data: {
        orgId,
        name: quote.companyName,
        carrierCode: await nextCarrierCode(orgId, job.destCountry),
        contactName: quote.contactName || null,
        contactEmail: quote.contactEmail || null,
        contactPhone: quote.contactPhone || null,
        status: "ACTIVE",
      },
    })
  }

  await db.$transaction([
    db.transportJobPublicQuote.update({ where: { id: quoteId }, data: { status: "ACCEPTED" } }),
    db.transportJobPublicQuote.updateMany({ where: { jobId, id: { not: quoteId } }, data: { status: "REJECTED" } }),
    db.transportQuote.updateMany({ where: { jobId }, data: { status: "REJECTED" } }),
    db.transportJob.update({ where: { id: jobId }, data: { status: "BOOKED", bookedCarrierId: carrier.id } }),
  ])

  await logAudit({
    orgId,
    userId,
    action: "accept_public_quote",
    entityType: "TransportJob",
    entityId: jobId,
    after: { quoteId, carrierId: carrier.id, carrierCreated: true },
  })

  // Best-effort — this is the ONLY way to reach a transporter who quoted
  // through the public link (no account, no in-app notification). A failed
  // send must never undo the booking that already happened above. `notified`
  // tells the caller whether it's safe to assume the transporter knows, or
  // whether the org needs to call/message them directly (e.g. no email on
  // file, or RESEND_API_KEY isn't configured in this environment).
  let notified = false
  if (quote.contactEmail) {
    const result = await sendTransportQuoteAcceptedEmail(quote.contactEmail, {
      companyName: quote.companyName,
      jobNumber: job.jobNumber,
      cargoDescription: job.cargoDescription,
      originLocation: job.originLocation,
      destLocation: job.destLocation,
      price: quote.price.toString(),
      currency: quote.currency,
    })
    notified = result !== null
  }

  const updatedJob = await db.transportJob.findUnique({ where: { id: jobId } })
  return { job: updatedJob, notified, hasContactEmail: Boolean(quote.contactEmail) }
}

const REGION_TOKEN_RE = /[a-z]+/g

function tokens(value: string | null | undefined) {
  if (!value) return []
  return value.toLowerCase().match(REGION_TOKEN_RE) ?? []
}

/**
 * Simple rule-based matching (location + equipment compatibility +
 * compliance flags) — no AI, no external data. Scores 0-100 from how many
 * of the job's requirements a carrier record satisfies, so it's fully
 * explainable and works with whatever carriers this org has already
 * onboarded.
 */
export async function computeTransportJobMatches(orgId: string, jobId: string) {
  const db = tenantDb(orgId)
  const job = await db.transportJob.findUnique({ where: { id: jobId } })
  if (!job) throw new TransportJobError("Transport job not found", 404)

  const carriers = await db.carrier.findMany({ where: { status: "ACTIVE" } })

  const originTokens = new Set([...tokens(job.originCountry), ...tokens(job.originCity), ...tokens(job.originLocation)])
  const destTokens = new Set([...tokens(job.destCountry), ...tokens(job.destCity), ...tokens(job.destLocation)])
  const isCrossBorder = Boolean(job.originCountry && job.destCountry && job.originCountry !== job.destCountry)

  const matches = carriers.map((c) => {
    let score = 0
    let maxScore = 0
    const reasons: string[] = []

    maxScore += 30
    if (job.vehicleType && c.vehicleTypes.includes(job.vehicleType)) {
      score += 30
      reasons.push("Has the required vehicle type")
    } else if (!job.vehicleType || c.vehicleTypes.length === 0) {
      score += 10
    }

    maxScore += 25
    const carrierRegionTokens = new Set(c.operatingRegions.flatMap((r) => tokens(r)).concat(tokens(c.country)))
    const coversOrigin = [...originTokens].some((t) => carrierRegionTokens.has(t))
    const coversDest = [...destTokens].some((t) => carrierRegionTokens.has(t))
    if (coversOrigin && coversDest) {
      score += 25
      reasons.push("Covers both origin and destination")
    } else if (coversOrigin || coversDest) {
      score += 12
      reasons.push("Covers part of the route")
    }

    maxScore += 15
    if (!isCrossBorder || c.crossBorder) {
      score += 15
      if (isCrossBorder) reasons.push("Cross-border capable")
    }

    maxScore += 10
    if (!job.refrigerationRequired || c.refrigerated) {
      score += 10
      if (job.refrigerationRequired) reasons.push("Has refrigerated capacity")
    }

    maxScore += 10
    if (!job.dangerousGoods || c.dangerousGoods) {
      score += 10
      if (job.dangerousGoods) reasons.push("Certified for dangerous goods")
    }

    maxScore += 10
    if (!job.vehicleCapacityTonnes || !c.maxCapacityTonnes || Number(c.maxCapacityTonnes) >= job.vehicleCapacityTonnes) {
      score += 10
    }

    return {
      carrierId: c.id,
      carrierName: c.name,
      rating: c.rating,
      vehicleTypes: c.vehicleTypes,
      operatingRegions: c.operatingRegions,
      matchPercent: Math.round((score / maxScore) * 100),
      reasons,
    }
  })

  return matches.sort((a, b) => b.matchPercent - a.matchPercent).slice(0, 20)
}
