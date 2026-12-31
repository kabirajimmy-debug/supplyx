"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { PauseCircle, PlayCircle, Ban, FilePenLine, Download } from "lucide-react"

import {
  useValidateDeclaration,
  useSubmitDeclaration,
  useAssessDeclaration,
  useRecordPayment,
  useReleaseDeclaration,
  useClearDeclaration,
  useHoldDeclaration,
  useUnholdDeclaration,
  useCancelDeclaration,
  useAmendDeclaration,
  type CustomsDeclarationDetail,
} from "@/hooks/use-customs-declarations"
import { CUSTOMS_DECLARATION_STATUSES } from "@/lib/validations/customs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetFooter } from "@/components/ui/sheet"

const SUBMITTED_INDEX = CUSTOMS_DECLARATION_STATUSES.indexOf("SUBMITTED")
const TERMINAL_HOLD_STATUSES = new Set(["CLEARED", "CANCELLED"])
const CANCELLABLE_STATUSES = new Set<string>(
  CUSTOMS_DECLARATION_STATUSES.filter((s) => s !== "RELEASED" && s !== "CLEARED" && s !== "CANCELLED")
)

type ReasonAction = "hold" | "cancel" | "amend" | null

const PAYMENT_DEFAULTS = { paymentMode: "", bankName: "", paymentReference: "", receiptNumber: "", paidAmount: "" }

export function CustomsDeclarationActions({
  declaration,
  canSubmit,
  onDownloadPdf,
}: {
  declaration: CustomsDeclarationDetail
  canSubmit: boolean
  onDownloadPdf?: () => void
}) {
  const router = useRouter()
  const [reasonAction, setReasonAction] = useState<ReasonAction>(null)
  const [reason, setReason] = useState("")
  const [showPayment, setShowPayment] = useState(false)
  const [payment, setPayment] = useState(PAYMENT_DEFAULTS)

  const validateMutation = useValidateDeclaration(declaration.id)
  const submitMutation = useSubmitDeclaration(declaration.id)
  const assessMutation = useAssessDeclaration(declaration.id)
  const paymentMutation = useRecordPayment(declaration.id)
  const releaseMutation = useReleaseDeclaration(declaration.id)
  const clearMutation = useClearDeclaration(declaration.id)
  const holdMutation = useHoldDeclaration(declaration.id)
  const unholdMutation = useUnholdDeclaration(declaration.id)
  const cancelMutation = useCancelDeclaration(declaration.id)
  const amendMutation = useAmendDeclaration(declaration.id)

  const status = declaration.status
  const statusIndex = CUSTOMS_DECLARATION_STATUSES.indexOf(status as (typeof CUSTOMS_DECLARATION_STATUSES)[number])

  const showValidate = ["DRAFT", "DOCUMENTS_ATTACHED"].includes(status)
  const showSubmit = ["DRAFT", "DOCUMENTS_ATTACHED", "VALIDATED"].includes(status)
  const showAssess = status === "SUBMITTED"
  const showRecordPayment = status === "AWAITING_PAYMENT"
  const showRelease = status === "UNDER_REVIEW"
  const showClear = status === "RELEASED"
  // Always available — the PDF itself renders a DRAFT watermark below SUBMITTED, so an early preview/download is safe and matches "Preview/Download Draft" from the workflow spec.
  const showDownloadPdf = true
  const showHoldToggle = !TERMINAL_HOLD_STATUSES.has(status)
  const showAmend = statusIndex >= SUBMITTED_INDEX
  const showCancel = CANCELLABLE_STATUSES.has(status)

  async function handleValidate() {
    try {
      const result = await validateMutation.mutateAsync()
      const errorCount = result.items.filter((i) => i.severity === "error").length
      if (result.canSubmit) {
        toast.success("Declaration is ready to submit")
      } else {
        toast.warning(`${errorCount} issue${errorCount === 1 ? "" : "s"} must be fixed before submission`)
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't run validation")
    }
  }

  async function handleSubmit() {
    try {
      await submitMutation.mutateAsync()
      toast.success("Declaration submitted")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't submit declaration")
    }
  }

  async function handleAssess() {
    try {
      await assessMutation.mutateAsync()
      toast.success("Declaration assessed")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't assess declaration")
    }
  }

  async function handleRecordPayment() {
    try {
      await paymentMutation.mutateAsync({
        paymentMode: payment.paymentMode || undefined,
        bankName: payment.bankName || undefined,
        paymentReference: payment.paymentReference || undefined,
        receiptNumber: payment.receiptNumber || undefined,
        paidAmount: payment.paidAmount === "" ? undefined : Number(payment.paidAmount),
      })
      toast.success("Payment recorded")
      setShowPayment(false)
      setPayment(PAYMENT_DEFAULTS)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't record payment")
    }
  }

  async function handleRelease() {
    try {
      await releaseMutation.mutateAsync()
      toast.success("Declaration released")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't release declaration")
    }
  }

  async function handleClear() {
    try {
      await clearMutation.mutateAsync()
      toast.success("Declaration cleared")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't clear declaration")
    }
  }

  async function handleUnhold() {
    try {
      await unholdMutation.mutateAsync()
      toast.success("Hold released")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't release hold")
    }
  }

  async function handleReasonConfirm() {
    if (!reason.trim()) {
      toast.error("A reason is required")
      return
    }
    try {
      if (reasonAction === "hold") {
        await holdMutation.mutateAsync(reason.trim())
        toast.success("Declaration put on hold")
      } else if (reasonAction === "cancel") {
        await cancelMutation.mutateAsync(reason.trim())
        toast.success("Declaration cancelled")
      } else if (reasonAction === "amend") {
        const amended = await amendMutation.mutateAsync(reason.trim())
        toast.success("Amendment created")
        router.push(`/dashboard/logistics/customs/declarations/${amended.id}`)
      }
      setReasonAction(null)
      setReason("")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't complete action")
    }
  }

  const reasonPending = holdMutation.isPending || cancelMutation.isPending || amendMutation.isPending

  const reasonCopy: Record<Exclude<ReasonAction, null>, { title: string; description: string; actionLabel: string }> = {
    hold: { title: "Hold declaration", description: "Explain why this declaration is being held.", actionLabel: "Put on hold" },
    cancel: { title: "Cancel declaration", description: "Explain why this declaration is being cancelled.", actionLabel: "Cancel declaration" },
    amend: { title: "Amend declaration", description: "Explain why this declaration needs an amendment. A new version will be created.", actionLabel: "Create amendment" },
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {showValidate && (
        <Button size="sm" variant="outline" onClick={handleValidate} disabled={validateMutation.isPending}>
          {validateMutation.isPending ? "Validating..." : "Validate"}
        </Button>
      )}
      {showSubmit && (
        <Button size="sm" onClick={handleSubmit} disabled={!canSubmit || submitMutation.isPending}>
          {submitMutation.isPending ? "Submitting..." : "Submit"}
        </Button>
      )}
      {showAssess && (
        <Button size="sm" onClick={handleAssess} disabled={assessMutation.isPending}>
          {assessMutation.isPending ? "Assessing..." : "Assess"}
        </Button>
      )}
      {showRecordPayment && (
        <Button size="sm" onClick={() => setShowPayment(true)}>
          Record payment
        </Button>
      )}
      {showRelease && (
        <Button size="sm" onClick={handleRelease} disabled={releaseMutation.isPending}>
          {releaseMutation.isPending ? "Releasing..." : "Release"}
        </Button>
      )}
      {showClear && (
        <Button size="sm" onClick={handleClear} disabled={clearMutation.isPending}>
          {clearMutation.isPending ? "Clearing..." : "Clear"}
        </Button>
      )}
      {showDownloadPdf && (
        <Button size="sm" variant="outline" onClick={onDownloadPdf}>
          <Download className="size-4" /> Download PDF
        </Button>
      )}
      {showHoldToggle &&
        (declaration.onHold ? (
          <Button size="sm" variant="outline" onClick={handleUnhold} disabled={unholdMutation.isPending}>
            <PlayCircle className="size-4" /> {unholdMutation.isPending ? "Releasing..." : "Unhold"}
          </Button>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setReasonAction("hold")}>
            <PauseCircle className="size-4" /> Hold
          </Button>
        ))}
      {showAmend && (
        <Button size="sm" variant="outline" onClick={() => setReasonAction("amend")}>
          <FilePenLine className="size-4" /> Amend
        </Button>
      )}
      {showCancel && (
        <Button size="sm" variant="destructive" onClick={() => setReasonAction("cancel")}>
          <Ban className="size-4" /> Cancel
        </Button>
      )}

      <Sheet
        open={reasonAction !== null}
        onOpenChange={(open) => {
          if (!open) {
            setReasonAction(null)
            setReason("")
          }
        }}
      >

        <SheetContent>
          {reasonAction && (
            <>
              <SheetHeader>
                <SheetTitle>{reasonCopy[reasonAction].title}</SheetTitle>
                <SheetDescription>{reasonCopy[reasonAction].description}</SheetDescription>
              </SheetHeader>
              <div className="px-4">
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Reason"
                  rows={4}
                  autoFocus
                />
              </div>
              <SheetFooter>
                <Button onClick={handleReasonConfirm} disabled={reasonPending || !reason.trim()} variant={reasonAction === "cancel" ? "destructive" : "default"}>
                  {reasonPending ? "Saving..." : reasonCopy[reasonAction].actionLabel}
                </Button>
              </SheetFooter>
            </>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={showPayment} onOpenChange={setShowPayment}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Record payment</SheetTitle>
            <SheetDescription>Record duties/taxes payment details for this declaration.</SheetDescription>
          </SheetHeader>
          <div className="space-y-3 px-4">
            <Input
              placeholder="Payment mode"
              value={payment.paymentMode}
              onChange={(e) => setPayment((p) => ({ ...p, paymentMode: e.target.value }))}
            />
            <Input
              placeholder="Bank name"
              value={payment.bankName}
              onChange={(e) => setPayment((p) => ({ ...p, bankName: e.target.value }))}
            />
            <Input
              placeholder="Payment reference"
              value={payment.paymentReference}
              onChange={(e) => setPayment((p) => ({ ...p, paymentReference: e.target.value }))}
            />
            <Input
              placeholder="Receipt number"
              value={payment.receiptNumber}
              onChange={(e) => setPayment((p) => ({ ...p, receiptNumber: e.target.value }))}
            />
            <Input
              type="number"
              step="0.01"
              placeholder="Amount paid"
              value={payment.paidAmount}
              onChange={(e) => setPayment((p) => ({ ...p, paidAmount: e.target.value }))}
            />
          </div>
          <SheetFooter>
            <Button onClick={handleRecordPayment} disabled={paymentMutation.isPending}>
              {paymentMutation.isPending ? "Saving..." : "Record payment"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}
