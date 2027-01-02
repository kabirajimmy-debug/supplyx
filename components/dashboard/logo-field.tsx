"use client"

import { useRef, useState } from "react"
import { ImagePlus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"

const MAX_W = 600
const MAX_H = 240

/** Reads an image file, scales it to fit MAX_W x MAX_H and returns a PNG data URL (PDFs accept PNG/JPEG only). */
async function toPngDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error("That file isn't an image we can read"))
      el.src = url
    })
    const scale = Math.min(1, MAX_W / img.naturalWidth, MAX_H / img.naturalHeight)
    const canvas = document.createElement("canvas")
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/png")
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function LogoField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  async function pick(file: File | undefined) {
    if (!file) return
    setError(null)
    try {
      const dataUrl = await toPngDataUrl(file)
      if (dataUrl.length > 700_000) throw new Error("This logo is too detailed; try a simpler or smaller image")
      onChange(dataUrl)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read the image")
    } finally {
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-ink">Company logo</p>
      <p className="text-xs text-ink-faint">Printed at the top of invoices, purchase orders and contracts. PNG, JPEG, SVG or WebP; it is resized automatically.</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 w-48 items-center justify-center rounded-lg border border-dashed border-border bg-muted/40 p-2">
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element -- data URL preview
            <img src={value} alt="Company logo" className="max-h-full max-w-full object-contain" />
          ) : (
            <span className="text-xs text-ink-faint">No logo</span>
          )}
        </div>
        <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()}>
          <ImagePlus className="size-4" /> {value ? "Replace logo" : "Upload logo"}
        </Button>
        {value && (
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange("")}>
            <Trash2 className="size-4" /> Remove
          </Button>
        )}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      <p className="text-xs text-ink-faint">Click Save below to keep the change.</p>
    </div>
  )
}
