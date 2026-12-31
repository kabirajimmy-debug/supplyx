"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { toast } from "sonner"
import { Send, Upload, FileText } from "lucide-react"

import {
  useTrade,
  useTradeMessages,
  usePostTradeMessage,
  useTradeEvents,
  useTradeDocuments,
  useAddTradeDocument,
} from "@/hooks/use-trades"
import { useFileUpload } from "@/hooks/use-file-upload"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"

const STATUS_TONE: Record<string, StatusTone> = {
  RFQ_OPEN: "faint",
  NEGOTIATION: "info",
  AWARDED: "success",
  PO_CREATED: "success",
  IN_TRANSIT: "info",
  CUSTOMS: "warning",
  DELIVERED: "success",
  COMPLETED: "success",
  CANCELLED: "danger",
}

function TradeOverview({ tradeId }: { tradeId: string }) {
  const { data: trade } = useTrade(tradeId)
  const counterpart = trade.myRole === "buyer" ? trade.sellerOrg : trade.buyerOrg

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="grid gap-4 p-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-ink-faint">Trading with</p>
            <p className="font-medium text-ink">{counterpart.name}</p>
            {counterpart.country && <p className="text-sm text-ink-muted">{counterpart.country}</p>}
          </div>
          <div>
            <p className="text-xs text-ink-faint">Your role</p>
            <p className="font-medium capitalize text-ink">{trade.myRole}</p>
          </div>
          {trade.value && (
            <div>
              <p className="text-xs text-ink-faint">Value</p>
              <p className="font-medium text-ink">
                {trade.currency} {trade.value}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Linked records</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {trade.rfq && <p>RFQ: {trade.rfq.title}</p>}
          {trade.purchaseOrder &&
            (trade.myRole === "buyer" ? (
              <p>
                Purchase Order:{" "}
                <Link href={`/dashboard/procurement/purchase-orders/${trade.purchaseOrder.id}`} className="text-brand hover:underline">
                  {trade.purchaseOrder.poNumber}
                </Link>
              </p>
            ) : (
              <p>
                Purchase Order: {trade.purchaseOrder.poNumber}{" "}
                <span className="text-ink-faint">(in the buyer&apos;s own Procurement module)</span>
              </p>
            ))}
          {trade.shipment && <p>Shipment: {trade.shipment.referenceNumber ?? trade.shipment.id}</p>}
          {!trade.rfq && !trade.purchaseOrder && !trade.shipment && <p className="text-ink-faint">No linked records yet.</p>}
        </CardContent>
      </Card>
    </div>
  )
}

function TradeMessages({ tradeId }: { tradeId: string }) {
  const { data, isLoading } = useTradeMessages(tradeId)
  const postMutation = usePostTradeMessage(tradeId)
  const [text, setText] = useState("")

  async function handleSend() {
    if (!text.trim()) return
    try {
      await postMutation.mutateAsync(text.trim())
      setText("")
    } catch {
      toast.error("Couldn't send message")
    }
  }

  return (
    <div className="space-y-4">
      <div className="max-h-96 space-y-3 overflow-y-auto rounded-xl border border-border p-4">
        {isLoading ? (
          <p className="text-sm text-ink-faint">Loading messages...</p>
        ) : data?.messages.length === 0 ? (
          <p className="text-sm text-ink-faint">No messages yet — say hello.</p>
        ) : (
          data?.messages.map((m) => (
            <div key={m.id}>
              <p className="text-xs text-ink-faint">
                {m.senderOrg.name} · {m.senderUser.name} · {new Date(m.createdAt).toLocaleString()}
              </p>
              <p className="text-sm text-ink">{m.body}</p>
            </div>
          ))
        )}
      </div>
      <div className="flex gap-2">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a message..." rows={2} className="flex-1" />
        <Button type="button" onClick={handleSend} disabled={postMutation.isPending || !text.trim()}>
          <Send className="size-4" />
        </Button>
      </div>
    </div>
  )
}

function TradeDocuments({ tradeId }: { tradeId: string }) {
  const { data, isLoading } = useTradeDocuments(tradeId)
  const { upload, isUploading } = useFileUpload()
  const addMutation = useAddTradeDocument(tradeId)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const { fileUrl, fileName } = await upload(file, "Trade", tradeId)
      await addMutation.mutateAsync({ fileUrl, fileName, mimeType: file.type, sizeBytes: file.size })
      toast.success("Document shared")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed")
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-4">
      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileSelected} />
      <Button type="button" variant="outline" disabled={isUploading} onClick={() => fileInputRef.current?.click()}>
        <Upload className="size-4" /> {isUploading ? "Uploading..." : "Share a document"}
      </Button>

      {isLoading ? (
        <p className="text-sm text-ink-faint">Loading documents...</p>
      ) : data?.documents.length === 0 ? (
        <p className="text-sm text-ink-faint">No documents shared yet.</p>
      ) : (
        <div className="rounded-xl border border-border">
          {data?.documents.map((d, i) => (
            <a
              key={d.id}
              href={d.fileUrl}
              target="_blank"
              rel="noreferrer"
              className={`flex items-center gap-3 px-4 py-3 text-sm hover:bg-muted ${i > 0 ? "border-t border-border" : ""}`}
            >
              <FileText className="size-4 text-ink-faint" />
              <div>
                <p className="font-medium text-ink">{d.fileName}</p>
                <p className="text-xs text-ink-faint">
                  {d.org.name} · {d.uploadedBy.name} · {new Date(d.createdAt).toLocaleDateString()}
                </p>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}

function TradeActivity({ tradeId }: { tradeId: string }) {
  const { data, isLoading } = useTradeEvents(tradeId)

  if (isLoading) return <p className="text-sm text-ink-faint">Loading activity...</p>
  if (data?.events.length === 0) return <p className="text-sm text-ink-faint">No activity recorded yet.</p>

  return (
    <div className="space-y-3">
      {data?.events.map((e) => (
        <div key={e.id} className="flex items-start gap-3 text-sm">
          <div className="mt-1.5 size-1.5 shrink-0 rounded-full bg-brand" />
          <div>
            <p className="text-ink">
              <span className="font-medium">{e.actorOrg.name}</span> — {e.type.replaceAll("_", " ")}
            </p>
            <p className="text-xs text-ink-faint">{new Date(e.createdAt).toLocaleString()}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export function TradeRoom({ tradeId }: { tradeId: string }) {
  const { data: trade } = useTrade(tradeId)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-ink">Trade GSC-TRD-{String(trade.tradeSeq).padStart(6, "0")}</h2>
        <StatusBadge label={trade.status.replaceAll("_", " ")} tone={STATUS_TONE[trade.status] ?? "faint"} />
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="pt-4">
          <TradeOverview tradeId={tradeId} />
        </TabsContent>
        <TabsContent value="messages" className="pt-4">
          <TradeMessages tradeId={tradeId} />
        </TabsContent>
        <TabsContent value="documents" className="pt-4">
          <TradeDocuments tradeId={tradeId} />
        </TabsContent>
        <TabsContent value="activity" className="pt-4">
          <TradeActivity tradeId={tradeId} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
