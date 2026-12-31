"use client"

import { createContext, useCallback, useContext, useState, type ReactNode } from "react"

interface ChatPanelContextValue {
  isOpen: boolean
  toggle: () => void
  open: () => void
  close: () => void
}

const ChatPanelContext = createContext<ChatPanelContextValue | null>(null)

/** Shared open/close state for the AI chat panel, so both its own floating trigger and the header's AI Assistant icon control the same panel instance. */
export function ChatPanelProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false)
  const toggle = useCallback(() => setIsOpen((v) => !v), [])
  const open = useCallback(() => setIsOpen(true), [])
  const close = useCallback(() => setIsOpen(false), [])

  return <ChatPanelContext.Provider value={{ isOpen, toggle, open, close }}>{children}</ChatPanelContext.Provider>
}

export function useChatPanel() {
  const ctx = useContext(ChatPanelContext)
  if (!ctx) throw new Error("useChatPanel must be used within ChatPanelProvider")
  return ctx
}
