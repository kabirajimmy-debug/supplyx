"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Mail } from "lucide-react"

import { apiFetch } from "@/lib/api-client"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export type EmailEntityType = "PurchaseOrder" | "SalesInvoice" | "SalesOrder" | "DeliveryNote" | "Contract"

interface EmailLog {
  id: string
  to: string[]
  cc: string[]
  subject: string
  status: string
  error: string | null
  sentByName: string | null
  createdAt: string
}

async function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new Error("Couldn't read the PDF"))
    r.readAsDataURL(blob)
  })
}

const splitEmails = (v: string) =>
  v
    .split(/[,;\s]+/)
    .map((e) => e.trim())
    .filter(Boolean)

/**
 * "Email" action for a document: builds the PDF in the browser, sends it from
 * the server with a cover message, and shows the sent history.
 */
export function EmailDocumentButton(props: {
  entityType: EmailEntityType
  entityId: string
  defaultTo: (string | null | undefined)[]
  defaultSubject: string
  defaultMessage: string
  buildPdf: () => Promise<{ blob: Blob; fileName: string }>
  label?: string
  onSent?: () => void
}) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [to, setTo] = useState(props.defaultTo.filter(Boolean).join(", "))
  const [cc, setCc] = useState("")
  const [subject, setSubject] = useState(props.defaultSubject)
  const [message, setMessage] = useState(props.defaultMessage)
  const key = ["document-emails", props.entityType, props.entityId]
  const history = useQuery({
    queryKey: key,
    queryFn: () => apiFetch<{ emails: EmailLog[] }>(`/api/v1/documents/email?entityType=${props.entityType}&entityId=${props.entityId}`),
    enabled: open,
  })
  const send = useMutation({
    mutationFn: async () => {
      const { blob, fileName } = await props.buildPdf()
      return apiFetch(`/api/v1/documents/email`, {
        method: "POST",
        body: JSON.stringify({
          entityType: props.entityType,
          entityId: props.entityId,
          to: splitEmails(to),
          cc: splitEmails(cc),
          subject,
          message,
          fileName,
          pdfBase64: await blobToBase64(blob),
        }),
      })
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await send.mutateAsync()
      toast.success(`Sent to ${splitEmails(to).join(", ")}`)
      setOpen(false)
      props.onSent?.()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't send")
    }
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Mail className="size-4" /> {props.label ?? "Email"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <form onSubmit={submit} className="space-y-3 p-5">
            <h2 className="text-lg font-semibold text-ink">Email document</h2>
            <div className="space-y-1.5">
              <Label htmlFor="em-to">To</Label>
              <Input id="em-to" value={to} onChange={(e) => setTo(e.target.value)} placeholder="name@company.com, other@company.com" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="em-cc">CC</Label>
              <Input id="em-cc" value={cc} onChange={(e) => setCc(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="em-subject">Subject</Label>
              <Input id="em-subject" value={subject} onChange={(e) => setSubject(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="em-msg">Message</Label>
              <Textarea id="em-msg" rows={6} value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>
            <p className="text-xs text-ink-faint">The PDF is attached. Replies go to your email address.</p>
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={send.isPending || !to.trim()}>
                {send.isPending ? "Sending..." : "Send"}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
            </div>
            {history.data && history.data.emails.length > 0 && (
              <div className="border-t border-border pt-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-muted">Sent history</p>
                <ul className="max-h-40 space-y-1 overflow-y-auto text-xs">
                  {history.data.emails.map((m) => (
                    <li key={m.id} className="flex justify-between gap-3">
                      <span className="text-ink">
                        {new Date(m.createdAt).toLocaleString("en-GB")} · {m.to.join(", ")}
                        {m.sentByName && <span className="text-ink-faint"> · by {m.sentByName}</span>}
                      </span>
                      <span className={m.status === "SENT" ? "text-success" : "text-destructive"} title={m.error ?? undefined}>
                        {m.status === "SENT" ? "Sent" : m.status === "NOT_CONFIGURED" ? "Not configured" : "Failed"}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
