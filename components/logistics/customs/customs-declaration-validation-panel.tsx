"use client"

import { useEffect, useState } from "react"
import { XCircle, AlertTriangle, CheckCircle2 } from "lucide-react"

import { useValidateDeclaration } from "@/hooks/use-customs-declarations"
import type { ValidationItem } from "@/lib/customs-validation"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

/**
 * Runs the server-side completeness/consistency check once on mount and
 * exposes a manual re-check. Lifts the latest {items, canSubmit} up via
 * onResult so the parent detail page can pass canSubmit through to
 * CustomsDeclarationActions without both components re-fetching separately.
 */
export function CustomsDeclarationValidationPanel({
  declarationId,
  onResult,
}: {
  declarationId: string
  onResult?: (result: { items: ValidationItem[]; canSubmit: boolean }) => void
}) {
  const validateMutation = useValidateDeclaration(declarationId)
  const [items, setItems] = useState<ValidationItem[] | null>(null)
  const [canSubmit, setCanSubmit] = useState(false)
  const [hasRun, setHasRun] = useState(false)

  useEffect(() => {
    let cancelled = false
    validateMutation.mutate(undefined, {
      onSuccess: (result) => {
        if (cancelled) return
        setItems(result.items)
        setCanSubmit(result.canSubmit)
        setHasRun(true)
        onResult?.({ items: result.items, canSubmit: result.canSubmit })
      },
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per declaration, not on every mutation-object identity change
  }, [declarationId])

  async function handleRecheck() {
    try {
      const result = await validateMutation.mutateAsync()
      setItems(result.items)
      setCanSubmit(result.canSubmit)
      setHasRun(true)
      onResult?.({ items: result.items, canSubmit: result.canSubmit })
    } catch {
      // mutation error state (validateMutation.isError) already reflects the failure
    }
  }

  const errorCount = items?.filter((i) => i.severity === "error").length ?? 0
  const warningCount = items?.filter((i) => i.severity === "warning").length ?? 0
  const isReady = hasRun && (items?.length === 0 || (canSubmit && errorCount === 0))

  const grouped = new Map<string, ValidationItem[]>()
  for (const item of items ?? []) {
    const list = grouped.get(item.section) ?? []
    list.push(item)
    grouped.set(item.section, list)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Validation</CardTitle>
        <CardAction>
          <Button size="sm" variant="outline" onClick={handleRecheck} disabled={validateMutation.isPending}>
            {validateMutation.isPending ? "Checking..." : "Re-check"}
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-4">
        {!hasRun && validateMutation.isPending && <p className="text-sm text-ink-muted">Running validation…</p>}

        {validateMutation.isError && (
          <p className="text-sm text-danger">Couldn&apos;t run validation. Try re-check.</p>
        )}

        {hasRun && isReady && (
          <div className="flex items-center gap-2 rounded-lg bg-success-tint px-3 py-2 text-sm font-medium text-success">
            <CheckCircle2 className="size-4" />
            Ready to submit
            {warningCount > 0 && (
              <span className="font-normal text-ink-muted">
                ({warningCount} warning{warningCount === 1 ? "" : "s"})
              </span>
            )}
          </div>
        )}

        {hasRun && !isReady && items && items.length > 0 && (
          <div className="space-y-4">
            {[...grouped.entries()].map(([section, sectionItems]) => (
              <div key={section} className="space-y-1.5">
                <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{section}</p>
                <ul className="space-y-1">
                  {sectionItems.map((item, i) => (
                    <li key={`${item.code}-${i}`} className="flex items-start gap-2 text-sm">
                      {item.severity === "error" ? (
                        <XCircle className="mt-0.5 size-4 shrink-0 text-danger" />
                      ) : (
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
                      )}
                      <span className={item.severity === "error" ? "text-ink" : "text-ink-muted"}>{item.message}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
