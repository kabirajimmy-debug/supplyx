"use client"

import { useState } from "react"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport, type UIMessage } from "ai"
import { AnimatePresence, motion } from "framer-motion"
import { Sparkles, X, Send, Loader2, Check, Ban, History, Plus, ArrowLeft } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { apiFetch, ApiError } from "@/lib/api-client"
import { useChatPanel } from "@/components/ai/chat-panel-store"
import { useAiConversations, type AiConversationDetail } from "@/hooks/use-ai"

function ToolCallBubble({ type }: { type: string }) {
  const toolName = type.replace(/^tool-/, "").replace(/([A-Z])/g, " $1").trim().toLowerCase()
  return (
    <div className="flex items-center gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-ink-muted">
      <Loader2 className="size-3 animate-spin" />
      Checking {toolName}...
    </div>
  )
}

interface Proposal {
  type: "createRequisition" | "advanceShipment" | "publishListing"
  summary: string
  payload: unknown
}

function getProposal(output: unknown): Proposal | null {
  if (output && typeof output === "object" && "proposal" in output) {
    const p = (output as { proposal?: unknown }).proposal
    if (p && typeof p === "object" && "type" in p && "summary" in p && "payload" in p) return p as Proposal
  }
  return null
}

function ProposalCard({ proposal }: { proposal: Proposal }) {
  const [status, setStatus] = useState<"pending" | "confirming" | "done" | "dismissed" | "error">("pending")
  const [errorMessage, setErrorMessage] = useState("")

  async function handleConfirm() {
    setStatus("confirming")
    try {
      await apiFetch("/api/v1/ai/confirm-action", {
        method: "POST",
        body: JSON.stringify({ type: proposal.type, payload: proposal.payload }),
      })
      setStatus("done")
      toast.success("Done")
    } catch (error) {
      setStatus("error")
      setErrorMessage(error instanceof ApiError ? error.message : "Something went wrong")
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-violet/30 bg-violet-tint/40 p-3 text-xs">
      <p className="flex items-center gap-1.5 font-medium text-ink">
        <Sparkles className="size-3.5 text-violet" /> Proposed action
      </p>
      <p className="text-ink-muted">{proposal.summary}</p>
      {status === "pending" && (
        <div className="flex gap-2 pt-1">
          <Button type="button" size="sm" onClick={handleConfirm}>
            <Check className="size-3.5" /> Confirm
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setStatus("dismissed")}>
            <Ban className="size-3.5" /> Dismiss
          </Button>
        </div>
      )}
      {status === "confirming" && (
        <p className="flex items-center gap-1.5 text-ink-faint">
          <Loader2 className="size-3 animate-spin" /> Working...
        </p>
      )}
      {status === "done" && <p className="text-success">Confirmed.</p>}
      {status === "dismissed" && <p className="text-ink-faint">Dismissed — nothing was done.</p>}
      {status === "error" && <p className="text-danger">{errorMessage}</p>}
    </div>
  )
}

/** History list — separate from the chat itself so switching conversations never has to reset this component's own state. */
function HistoryList({ onSelect, onClose }: { onSelect: (conversationId: string, messages: UIMessage[]) => void; onClose: () => void }) {
  const { data, isLoading } = useAiConversations()

  return (
    <div className="flex-1 overflow-y-auto p-3">
      {isLoading ? (
        <p className="p-2 text-sm text-ink-faint">Loading history...</p>
      ) : !data || data.conversations.length === 0 ? (
        <p className="p-2 text-sm text-ink-faint">No past conversations yet.</p>
      ) : (
        <div className="space-y-1">
          {data.conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-muted"
              onClick={async () => {
                try {
                  const conversation = await apiFetch<AiConversationDetail>(`/api/v1/ai/conversations/${c.id}`)
                  onSelect(
                    conversation.id,
                    conversation.messages.map((m) => m.content as UIMessage)
                  )
                  onClose()
                } catch {
                  toast.error("Couldn't load that conversation")
                }
              }}
            >
              {c.title ?? "Untitled conversation"}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** The chat itself, keyed by conversationId in the parent so switching conversations cleanly resets useChat's internal state. */
function ChatPanelContent({ conversationId, initialMessages }: { conversationId: string; initialMessages: UIMessage[] }) {
  const [input, setInput] = useState("")
  const { messages, sendMessage, status, error } = useChat({
    id: conversationId,
    messages: initialMessages,
    transport: new DefaultChatTransport({
      api: "/api/v1/ai/chat",
      prepareSendMessagesRequest: ({ id, messages }) => ({
        body: { conversationId: id, messages: messages.slice(-1) },
      }),
    }),
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!input.trim()) return
    sendMessage({ text: input })
    setInput("")
  }

  return (
    <>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-sm text-ink-faint">
            Ask about underperforming suppliers, delayed POs, upcoming stockouts, YTD spend by category, or at-risk
            shipments — all scoped to your own organization&apos;s data. I can also draft a requisition or propose
            advancing a shipment — you&apos;ll always get a card to confirm before anything happens.
          </p>
        )}
        {messages.map((message) => (
          <motion.div
            key={message.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.15 }}
            className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}
          >
            <div
              className={cn(
                "max-w-[85%] space-y-1.5 rounded-2xl px-3.5 py-2.5 text-sm",
                message.role === "user" ? "bg-ink text-white" : "bg-muted text-ink"
              )}
            >
              {message.parts.map((part, i) => {
                if (part.type === "text") {
                  return (
                    <p key={i} className="whitespace-pre-wrap">
                      {part.text}
                    </p>
                  )
                }
                if (part.type.startsWith("tool-")) {
                  const output = "output" in part ? part.output : undefined
                  const proposal = "state" in part && part.state === "output-available" ? getProposal(output) : null
                  return proposal ? <ProposalCard key={i} proposal={proposal} /> : <ToolCallBubble key={i} type={part.type} />
                }
                return null
              })}
            </div>
          </motion.div>
        ))}
        {status === "submitted" && (
          <div className="flex items-center gap-2 text-xs text-ink-faint">
            <Loader2 className="size-3 animate-spin" /> Thinking...
          </div>
        )}
        {status === "error" && (
          <div className="rounded-lg border border-danger/30 bg-danger-tint px-3 py-2 text-sm text-danger">
            {error?.message || "Something went wrong reaching SupplyX AI — please try again."}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 border-t border-border p-3">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask SupplyX AI..."
          disabled={status === "streaming" || status === "submitted"}
        />
        <Button type="submit" size="icon" disabled={!input.trim() || status === "streaming" || status === "submitted"}>
          <Send className="size-4" />
        </Button>
      </form>
    </>
  )
}

export function ChatPanel({ entitled = true }: { entitled?: boolean }) {
  const { isOpen, toggle, close } = useChatPanel()
  const [showHistory, setShowHistory] = useState(false)
  const [conversationId, setConversationId] = useState(() => crypto.randomUUID())
  const [initialMessages, setInitialMessages] = useState<UIMessage[]>([])

  if (!entitled) return null

  function startNewConversation() {
    setConversationId(crypto.randomUUID())
    setInitialMessages([])
    setShowHistory(false)
  }

  return (
    <>
      <Button onClick={toggle} variant="ai" size="icon" className="fixed right-6 bottom-6 z-40 size-12 shadow-lg">
        <Sparkles className="size-5" />
      </Button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ x: 400, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 400, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[380px] flex-col border-l border-border bg-card shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border bg-[image:linear-gradient(to_bottom,var(--violet-tint),transparent)] px-4 py-3">
              <div className="flex items-center gap-2">
                {showHistory ? (
                  <Button variant="ghost" size="icon-sm" onClick={() => setShowHistory(false)}>
                    <ArrowLeft className="size-4" />
                  </Button>
                ) : (
                  <Sparkles className="size-4 text-violet" />
                )}
                <span className="font-semibold text-ink">{showHistory ? "History" : "SupplyX AI"}</span>
              </div>
              <div className="flex items-center gap-1">
                {!showHistory && (
                  <>
                    <Button variant="ghost" size="icon-sm" title="New conversation" onClick={startNewConversation}>
                      <Plus className="size-4" />
                    </Button>
                    <Button variant="ghost" size="icon-sm" title="History" onClick={() => setShowHistory(true)}>
                      <History className="size-4" />
                    </Button>
                  </>
                )}
                <Button variant="ghost" size="icon-sm" onClick={close}>
                  <X className="size-4" />
                </Button>
              </div>
            </div>

            {showHistory ? (
              <HistoryList
                onClose={() => setShowHistory(false)}
                onSelect={(id, msgs) => {
                  setConversationId(id)
                  setInitialMessages(msgs)
                }}
              />
            ) : (
              <ChatPanelContent key={conversationId} conversationId={conversationId} initialMessages={initialMessages} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
