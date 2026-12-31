"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/api-client"
import type { AgentDefinition, AgentKey, AgentReportType, ToolGroupKey } from "@/lib/ai/agent-registry"
import type { AgentReportContent } from "@/lib/ai/agent-report"

export type AssignmentStatus = "QUEUED" | "RUNNING" | "AWAITING_APPROVAL" | "COMPLETED" | "FAILED"
export type ActionStatus = "PENDING" | "APPROVED" | "REJECTED" | "EXECUTED" | "FAILED"
export type IntelVerification = "UNVERIFIED" | "VERIFIED" | "REJECTED"
export type IntelType = "MANUFACTURER" | "DISTRIBUTOR" | "WHOLESALER" | "SERVICE_PROVIDER" | "UNKNOWN"

export interface WorkforceAgent extends AgentDefinition {
  enabled: boolean
  tools: string[]
  withheldGroups: ToolGroupKey[]
  current: { id: string; title: string; status: AssignmentStatus; startedAt: string | null } | null
  lastActiveAt: string | null
  stats: {
    assignments: number
    completed: number
    failed: number
    active: number
    avgDurationSeconds: number | null
    toolCalls: number
    actionsRequested: number
    approvalRate: number | null
  }
}

export interface WorkforceResponse {
  agents: WorkforceAgent[]
  overview: { activeAssignments: number; awaitingApproval: number; completed90d: number; failed90d: number; reports: number; discoveredSuppliers: number; ownSuppliers: number }
  live: {
    running: { id: string; title: string; agentKey: string; status: AssignmentStatus; startedAt: string | null; createdAt: string }[]
    recent: { id: string; title: string; agentKey: string; status: AssignmentStatus; createdAt: string; startedAt: string | null; completedAt: string | null }[]
    activity: { id: string; agentKey: string; kind: "tool_call" | "text" | "error"; toolName: string | null; createdAt: string; assignment: { id: string; title: string } }[]
    pendingActions: { id: string; agentKey: string; actionType: string; title: string; createdAt: string }[]
    timeline: { date: string; assignments: number; failed: number }[]
  }
  sources: { googlePlaces: boolean; geoapify: boolean; activePlacesProvider: "google" | "geoapify" | null; ai: boolean; aiProvider: string | null; engine: "data" | "hybrid" | "ai" }
  serverTime: string
  canManage: boolean
  aiConfigured: boolean
}

export interface AssignmentListItem {
  id: string
  agentKey: string
  collaboratorKeys: string[]
  reportType: string
  title: string
  status: AssignmentStatus
  summary: string | null
  error: string | null
  createdAt: string
  startedAt: string | null
  completedAt: string | null
  createdBy: { name: string }
  _count: { steps: number; actionRequests: number; supplierIntelligence: number }
  report: { id: string } | null
}

export interface AgentActionRequest {
  id: string
  assignmentId: string | null
  agentKey: string
  actionType: string
  title: string
  rationale: string | null
  payload: Record<string, unknown>
  status: ActionStatus
  decidedAt: string | null
  decisionNote: string | null
  executionResult: unknown
  executionError: string | null
  createdAt: string
  decidedBy: { name: string } | null
  assignment?: { id: string; title: string } | null
}

export interface SupplierIntelRecord {
  id: string
  assignmentId: string | null
  name: string
  supplierType: IntelType
  country: string
  city: string | null
  address: string | null
  website: string | null
  email: string | null
  phone: string | null
  productCategories: string[]
  capabilities: string | null
  certifications: string[]
  indicativePrice: string | null
  moq: string | null
  leadTime: string | null
  productionCapacity: string | null
  latitude: number | null
  longitude: number | null
  locationPrecision: "address" | "city" | "country"
  sourceUrls: string[]
  missingInformation: string[]
  riskNotes: string | null
  investigatedAt: string
  verificationStatus: IntelVerification
  verifiedAt: string | null
  verifiedBy?: { name: string } | null
  convertedSupplierId: string | null
  assignment?: { id: string; title: string } | null
}

export interface AgentRunStep {
  id: string
  stepIndex: number
  agentKey: string
  kind: "tool_call" | "text" | "error"
  toolName: string | null
  input: unknown
  output: unknown
  createdAt: string
}

export interface AssignmentDetail extends Omit<AssignmentListItem, "_count" | "report"> {
  objective: string
  constraints: string | null
  steps: AgentRunStep[]
  report: { id: string; title: string; reportType: string; agentKey: string; content: AgentReportContent; createdAt: string } | null
  actionRequests: AgentActionRequest[]
  supplierIntelligence: SupplierIntelRecord[]
}

export interface AgentMemory {
  id: string
  agentKey: string | null
  kind: "CONTEXT" | "RULE" | "LESSON" | "DECISION"
  content: string
  isVerified: boolean
  sourceAssignmentId: string | null
  createdAt: string
}

const ACTIVE: AssignmentStatus[] = ["QUEUED", "RUNNING"]

export function useWorkforce() {
  return useQuery({
    queryKey: ["agents", "workforce"],
    queryFn: () => apiFetch<WorkforceResponse>("/api/v1/agents"),
    // Live board: fast while an agent is working, a slow heartbeat otherwise. Paused automatically in background tabs.
    refetchInterval: (q) => (q.state.data?.live.running.length ? 3000 : 20_000),
    staleTime: 2000,
  })
}

export function useToggleAgent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ key, enabled }: { key: AgentKey; enabled: boolean }) => apiFetch(`/api/v1/agents/${key}`, { method: "PATCH", body: JSON.stringify({ enabled }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents"] }),
  })
}

export function useAssignments(filter: { status?: string; agentKey?: string } = {}) {
  const qs = new URLSearchParams(Object.entries(filter).filter(([, v]) => !!v) as [string, string][]).toString()
  return useQuery({
    queryKey: ["agents", "assignments", filter],
    queryFn: () => apiFetch<{ assignments: AssignmentListItem[] }>(`/api/v1/agents/assignments${qs ? `?${qs}` : ""}`),
    refetchInterval: (q) => (q.state.data?.assignments.some((a) => ACTIVE.includes(a.status)) ? 4000 : false),
  })
}

export interface CreateAssignmentInput {
  agentKey: AgentKey | "auto"
  collaboratorKeys: AgentKey[]
  title: string
  objective: string
  constraints?: string
  reportType?: AgentReportType
}

export function useCreateAssignment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateAssignmentInput) => apiFetch<{ id: string }>("/api/v1/agents/assignments", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents"] }),
  })
}

export function useAssignment(id: string) {
  return useQuery({
    queryKey: ["agents", "assignment", id],
    queryFn: () => apiFetch<AssignmentDetail>(`/api/v1/agents/assignments/${id}`),
    refetchInterval: (q) => (q.state.data && ACTIVE.includes(q.state.data.status) ? 3000 : false),
  })
}

export function useRetryAssignment(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/agents/assignments/${id}`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents"] }),
  })
}

export function useAgentActions(status?: ActionStatus) {
  return useQuery({
    queryKey: ["agents", "actions", status ?? "all"],
    queryFn: () => apiFetch<{ actions: AgentActionRequest[]; canManage: boolean }>(`/api/v1/agents/actions${status ? `?status=${status}` : ""}`),
  })
}

export function useDecideAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, decision, note }: { id: string; decision: "approve" | "reject"; note?: string }) =>
      apiFetch<AgentActionRequest>(`/api/v1/agents/actions/${id}`, { method: "POST", body: JSON.stringify({ decision, note }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents"] }),
  })
}

export function useAgentReports() {
  return useQuery({
    queryKey: ["agents", "reports"],
    queryFn: () => apiFetch<{ reports: { id: string; assignmentId: string; agentKey: string; reportType: string; title: string; createdAt: string }[] }>("/api/v1/agents/reports"),
  })
}

export interface SourcingMapFilter {
  q?: string
  country?: string
  type?: IntelType
  verification?: IntelVerification
}

export interface OwnSupplierPin {
  id: string
  name: string
  country: string
  status: string
  qualityScore: number
  deliveryScore: number
  riskScore: number
  address: string | null
  latitude: number
  longitude: number
  locationPrecision: "address" | "city" | "country"
}

export interface DiscoverInput {
  query: string
  country: string
  city?: string
}

export interface DiscoverResult {
  provider: "google" | "geoapify"
  providerLabel: string
  found: number
  created: number
  alreadyKnown: number
  keywordMatched: number
}

/** Map-data supplier search (Google Places / OpenStreetMap) — no AI run involved. */
export function useDiscoverSuppliers() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: DiscoverInput) => apiFetch<DiscoverResult>("/api/v1/agents/supplier-intel/discover", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents"] }),
  })
}

export function useSupplierIntel(filter: SourcingMapFilter) {
  const qs = new URLSearchParams(Object.entries(filter).filter(([, v]) => !!v) as [string, string][]).toString()
  return useQuery({
    queryKey: ["agents", "supplier-intel", filter],
    queryFn: () => apiFetch<{ records: SupplierIntelRecord[]; ownSuppliers: OwnSupplierPin[]; ownSupplierTotal: number; countries: string[] }>(`/api/v1/agents/supplier-intel${qs ? `?${qs}` : ""}`),
  })
}

export function useSetIntelVerification() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, verificationStatus }: { id: string; verificationStatus: IntelVerification }) =>
      apiFetch(`/api/v1/agents/supplier-intel/${id}`, { method: "PATCH", body: JSON.stringify({ verificationStatus }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents"] }),
  })
}

export function useConvertIntel() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch<{ id: string }>(`/api/v1/agents/supplier-intel/${id}`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agents"] })
      qc.invalidateQueries({ queryKey: ["suppliers"] })
    },
  })
}

export function useAgentMemory() {
  return useQuery({ queryKey: ["agents", "memory"], queryFn: () => apiFetch<{ memories: AgentMemory[] }>("/api/v1/agents/memory") })
}

export function useCreateMemory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { agentKey: AgentKey | null; kind: "CONTEXT" | "RULE" | "DECISION"; content: string }) =>
      apiFetch("/api/v1/agents/memory", { method: "POST", body: JSON.stringify(input) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents", "memory"] }),
  })
}

export function useUpdateMemory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, isVerified }: { id: string; isVerified: boolean }) => apiFetch(`/api/v1/agents/memory/${id}`, { method: "PATCH", body: JSON.stringify({ isVerified }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents", "memory"] }),
  })
}

export function useDeleteMemory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch(`/api/v1/agents/memory/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agents", "memory"] }),
  })
}
