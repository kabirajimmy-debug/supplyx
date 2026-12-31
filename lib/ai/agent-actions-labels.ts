/** Client-safe action catalog — the executors and payload schemas live server-side in lib/ai/agent-actions.ts. */
export const AGENT_ACTION_TYPES = ["createRequisition", "createRfq", "advanceShipment", "addSupplierFromIntel", "sendSustainabilityRequest"] as const

export type AgentActionType = (typeof AGENT_ACTION_TYPES)[number]

export const AGENT_ACTION_LABELS: Record<AgentActionType, string> = {
  createRequisition: "Raise a purchase requisition",
  createRfq: "Create an RFQ and email invited suppliers",
  advanceShipment: "Advance a shipment milestone",
  addSupplierFromIntel: "Add a discovered supplier to your supplier records",
  sendSustainabilityRequest: "Email a supplier an ESG questionnaire",
}

export function isAgentActionType(value: string): value is AgentActionType {
  return (AGENT_ACTION_TYPES as readonly string[]).includes(value)
}
