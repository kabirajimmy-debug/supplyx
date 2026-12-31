"use client"

import { useState } from "react"
import Link from "next/link"
import { Loader2, FileText } from "lucide-react"

import { useCommunityRfqs } from "@/hooks/use-trading-community"
import { EmptyState } from "@/components/empty-state"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"

export function CommunityRfqsBrowse() {
  const [q, setQ] = useState("")
  const { data, isLoading, isFetching } = useCommunityRfqs(q.trim() || undefined)
  const rfqs = data?.rfqs ?? []

  return (
    <div className="space-y-4">
      <div className="relative w-full max-w-sm">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search RFQ titles..." />
        {isFetching && <Loader2 className="absolute right-2 top-1/2 size-4 -translate-y-1/2 animate-spin text-ink-faint" />}
      </div>

      {isLoading ? (
        <p className="text-sm text-ink-faint">Loading RFQs...</p>
      ) : rfqs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No open community RFQs"
          description="No organizations have published an RFQ to the Trading Community yet. Check back later, or publish your own from Procurement to invite quotes."
        />
      ) : (
        <div className="space-y-3">
          {rfqs.map((rfq) => (
            <Link key={rfq.id} href={`/dashboard/trading-community/rfqs/${rfq.id}`}>
              <Card className="transition-colors hover:border-brand">
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <p className="font-medium text-ink">{rfq.title}</p>
                    <p className="text-xs text-ink-faint">
                      {rfq.org.name}
                      {rfq.org.country ? ` · ${rfq.org.country}` : ""} · {rfq.lines.length} line{rfq.lines.length === 1 ? "" : "s"}
                    </p>
                  </div>
                  {rfq.dueDate && <p className="text-sm text-ink-muted">Due {new Date(rfq.dueDate).toLocaleDateString()}</p>}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
