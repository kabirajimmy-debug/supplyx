import { notFound } from "next/navigation"
import { CheckCircle2 } from "lucide-react"

import { getPublicDeclarationVerification } from "@/lib/customs-declarations"
import { StatusBadge } from "@/components/status-badge"
import { CUSTOMS_DECLARATION_STATUS_CONFIG, CUSTOMS_DECLARATION_TYPE_CONFIG } from "@/lib/status-config"

export default async function VerifyCustomsDeclarationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const result = await getPublicDeclarationVerification(token)
  if (!result) notFound()

  const statusConfig = CUSTOMS_DECLARATION_STATUS_CONFIG[result.status] ?? { label: result.status, tone: "faint" as const }
  const typeConfig = CUSTOMS_DECLARATION_TYPE_CONFIG[result.declarationType] ?? { label: result.declarationType, tone: "faint" as const }

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center bg-background px-4 py-10 text-ink">
      <div className="w-full rounded-2xl border border-border bg-card p-8 text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-success-tint">
          <CheckCircle2 className="size-6 text-success" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Document verification</p>
        <h1 className="mt-1 text-2xl font-bold">{result.declarationNumber}</h1>
        {result.version > 1 && <p className="text-sm text-ink-muted">Version {result.version}</p>}

        <div className="mt-4 flex justify-center gap-2">
          <StatusBadge label={typeConfig.label} tone={typeConfig.tone} />
          <StatusBadge label={statusConfig.label} tone={statusConfig.tone} />
        </div>

        <dl className="mt-6 space-y-3 text-left">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Issuing organization</dt>
            <dd className="mt-1 text-sm text-ink">{result.issuingOrganization}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Created</dt>
            <dd className="mt-1 text-sm text-ink">{new Date(result.createdAt).toLocaleDateString()}</dd>
          </div>
        </dl>

        <p className="mt-6 rounded-lg border border-border bg-muted p-3 text-xs text-ink-muted">{result.disclaimer}</p>
      </div>
    </div>
  )
}
