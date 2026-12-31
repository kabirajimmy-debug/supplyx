"use client"

import Link from "next/link"

import { useCustomsDeclaration } from "@/hooks/use-customs-declarations"
import { CustomsDeclarationForm } from "@/components/logistics/customs/customs-declaration-form"
import { buttonVariants } from "@/components/ui/button"

const EDITABLE_STATUSES = ["DRAFT", "DOCUMENTS_ATTACHED", "VALIDATED"]

export function CustomsDeclarationEditForm({ id }: { id: string }) {
  const { data: declaration } = useCustomsDeclaration(id)

  if (!EDITABLE_STATUSES.includes(declaration.status)) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-center">
        <p className="text-sm text-ink-muted">
          This declaration has been submitted and is locked. Use Amend from the detail page to make changes as a new
          version.
        </p>
        <Link href={`/dashboard/logistics/customs/declarations/${id}`} className={buttonVariants({ className: "mt-4" })}>
          Back to declaration
        </Link>
      </div>
    )
  }

  return <CustomsDeclarationForm existingDeclaration={declaration} />
}
