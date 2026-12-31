"use client"

import { Download, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { exportToExcel } from "@/lib/export-excel"
import { exportToPdf } from "@/lib/export-pdf"

interface ExportButtonsProps {
  title: string
  filename: string
  columns: { key: string; label: string }[]
  rows: Record<string, unknown>[]
}

export function ExportButtons({ title, filename, columns, rows }: ExportButtonsProps) {
  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={() => exportToExcel(rows, filename)} disabled={rows.length === 0}>
        <Download className="size-4" /> Excel
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => exportToPdf(title, columns, rows, filename)}
        disabled={rows.length === 0}
      >
        <FileText className="size-4" /> PDF
      </Button>
    </div>
  )
}
