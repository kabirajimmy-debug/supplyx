"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Sparkles } from "lucide-react"

import { useExtractQuote, type ExtractedQuote } from "@/hooks/use-ai"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet"

/**
 * Lets a user paste a supplier's quote (email, PDF export, pasted table) and
 * have AI extract structured line items — the "Quote to Requisition
 * Assistant". Nothing is written to the database here; onApply hands the
 * extracted draft back to the caller's form, which the user still has to
 * review and submit like any other requisition.
 */
export function QuoteExtractionPanel({ onApply }: { onApply: (extracted: ExtractedQuote) => void }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [preview, setPreview] = useState<ExtractedQuote | null>(null)
  const extractMutation = useExtractQuote()

  async function handleExtract() {
    if (!text.trim()) return
    try {
      const { extracted } = await extractMutation.mutateAsync(text)
      if (extracted.lines.length === 0) {
        toast.error("Couldn't find any line items in that text — try pasting the itemized part of the quote.")
        return
      }
      setPreview(extracted)
    } catch (error) {
      const message = error instanceof Error ? error.message : ""
      toast.error(message.includes("503") ? "AI extraction isn't configured yet." : "Couldn't extract that quote — please try again.")
    }
  }

  function handleApply() {
    if (!preview) return
    onApply(preview)
    toast.success(`Prefilled ${preview.lines.length} line(s) from the quote — review before submitting.`)
    setOpen(false)
    setText("")
    setPreview(null)
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setPreview(null)
      }}
    >
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Sparkles className="size-4" /> Paste supplier quote
      </Button>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>Extract from supplier quote</SheetTitle>
          <SheetDescription>
            Paste the text of a supplier&apos;s emailed quote below. AI extracts the line items into an editable draft —
            nothing is saved until you review and submit the requisition.
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-3 overflow-y-auto px-4">
          <Textarea
            rows={10}
            placeholder="Paste the supplier's quote text here..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          {!preview && (
            <Button type="button" size="sm" onClick={handleExtract} disabled={!text.trim() || extractMutation.isPending}>
              {extractMutation.isPending ? "Extracting..." : "Extract line items"}
            </Button>
          )}
          {preview && (
            <div className="space-y-2 rounded-xl border border-border p-3 text-sm">
              {preview.supplierNameGuess && (
                <p className="text-ink-muted">
                  Supplier guess: <span className="font-medium text-ink">{preview.supplierNameGuess}</span>
                </p>
              )}
              <ul className="space-y-1">
                {preview.lines.map((l, i) => (
                  <li key={i} className="flex justify-between gap-2 text-ink-muted">
                    <span className="truncate">{l.description}</span>
                    <span className="shrink-0 tabular-nums">
                      {l.qty} &times; {preview.currency} {l.unitPrice}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {preview && (
          <SheetFooter className="flex-row justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPreview(null)}>
              Start over
            </Button>
            <Button type="button" size="sm" onClick={handleApply}>
              Use these lines
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
