"use client"

import { MessageSquare } from "lucide-react"

import { useAiConversations } from "@/hooks/use-ai"
import { useChatPanel } from "@/components/ai/chat-panel-store"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { EmptyState } from "@/components/empty-state"

/**
 * A read-only entry point into recent SupplyX AI conversations — opens the
 * floating chat panel, which owns actually loading/resuming a conversation
 * (see components/ai/chat-panel.tsx's HistoryList). This just gives the
 * SupplyX AI page a reason to show past activity instead of only the
 * deterministic Insights list.
 */
export function ConversationHistoryList() {
  const { data, isLoading } = useAiConversations()
  const { open } = useChatPanel()

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquare className="size-4 text-violet" /> Recent conversations
        </CardTitle>
        <CardDescription>Pick up where you left off with SupplyX AI.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-ink-faint">Loading...</p>
        ) : !data || data.conversations.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="No conversations yet"
            description="Open SupplyX AI from the floating button to ask about your suppliers, purchase orders, shipments, or inventory."
          />
        ) : (
          <ul className="divide-y divide-border">
            {data.conversations.slice(0, 8).map((c) => (
              <li key={c.id}>
                <button type="button" onClick={open} className="block w-full py-2.5 text-left text-sm hover:opacity-80">
                  <p className="truncate font-medium text-ink">{c.title ?? "Untitled conversation"}</p>
                  <p className="text-xs text-ink-faint">{new Date(c.updatedAt).toLocaleString()}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
