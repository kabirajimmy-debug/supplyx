import { tool } from "ai"
import { z } from "zod"
import type { TenantDb } from "@/lib/tenant-db"

/** Logistics Agent — shipment risk, plus the one write-capable proposal (advanceShipment). */
export function buildLogisticsAgentTools(db: TenantDb) {
  return {
    getAtRiskShipments: tool({
      description: "Lists shipments that are past their ETA and not yet delivered, or currently held at customs.",
      inputSchema: z.object({ limit: z.number().int().positive().max(20).default(10) }),
      execute: async ({ limit }) => {
        const shipments = await db.shipment.findMany({
          where: { status: { not: "DELIVERED" } },
          include: { po: { select: { poNumber: true } } },
          take: 100,
        })

        const now = Date.now()
        const atRisk = shipments
          .filter((s) => s.status === "CUSTOMS" || (s.eta && s.eta.getTime() < now))
          .map((s) => ({
            id: s.id,
            po: s.po?.poNumber ?? null,
            route: `${s.originPort} -> ${s.destPort}`,
            status: s.status,
            eta: s.eta?.toISOString().slice(0, 10) ?? null,
            daysPastEta: s.eta ? Math.max(0, Math.floor((now - s.eta.getTime()) / 86_400_000)) : null,
          }))
          .slice(0, limit)

        return { shipments: atRisk }
      },
    }),

    proposeAdvanceShipment: tool({
      description:
        "Prepares a proposal to advance a shipment to its next carrier/customs milestone. Does NOT advance " +
        "anything — the user must click Confirm before it becomes real.",
      inputSchema: z.object({
        reference: z.string().describe("Shipment id, or the PO number it's linked to (e.g. 'PO-00001')"),
      }),
      execute: async ({ reference }) => {
        const shipment = await db.shipment.findFirst({
          where: { OR: [{ id: reference }, { po: { poNumber: reference } }] },
          include: { po: { select: { poNumber: true } } },
        })
        if (!shipment) return { error: `No shipment found matching "${reference}"` }
        if (shipment.status === "DELIVERED") return { error: "This shipment has already been delivered" }

        return {
          proposal: {
            type: "advanceShipment" as const,
            summary: `Advance shipment for ${shipment.po?.poNumber ?? `#${shipment.id.slice(-6)}`} (currently ${shipment.status}) to its next milestone`,
            payload: { shipmentId: shipment.id },
          },
        }
      },
    }),
  }
}
