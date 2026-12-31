"use client"

import { useEffect, useRef, useState } from "react"
import { Camera, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

// BarcodeDetector is supported in Chromium-based browsers (Chrome, Edge) but
// not Firefox or Safari as of this writing — this component always offers
// the manual-entry fallback alongside the camera, never camera-only.
declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => {
      detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>
    }
  }
}

export function BarcodeScanner({ onScan }: { onScan: (value: string) => void }) {
  const [isScanning, setIsScanning] = useState(false)
  const [manualValue, setManualValue] = useState("")
  const [supported, setSupported] = useState(true)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(typeof window !== "undefined" && !!window.BarcodeDetector)
  }, [])

  useEffect(() => {
    if (!isScanning || !supported) return

    let cancelled = false
    let rafId: number

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }

        const detector = new window.BarcodeDetector!({ formats: ["qr_code", "ean_13", "code_128", "upc_a"] })

        async function tick() {
          if (cancelled || !videoRef.current) return
          try {
            const results = await detector.detect(videoRef.current)
            if (results.length > 0) {
              onScan(results[0].rawValue)
              setIsScanning(false)
              return
            }
          } catch {
            // detection errors are transient (e.g. frame not ready yet) — keep trying
          }
          rafId = requestAnimationFrame(tick)
        }
        rafId = requestAnimationFrame(tick)
      } catch {
        setSupported(false)
      }
    }

    start()

    return () => {
      cancelled = true
      cancelAnimationFrame(rafId)
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [isScanning, supported, onScan])

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (manualValue.trim()) {
      onScan(manualValue.trim())
      setManualValue("")
    }
  }

  return (
    <div className="space-y-3">
      {supported && (
        <div>
          {isScanning ? (
            <div className="space-y-2">
              <video ref={videoRef} className="aspect-video w-full max-w-sm rounded-lg bg-ink" muted playsInline />
              <Button type="button" variant="outline" size="sm" onClick={() => setIsScanning(false)}>
                <X className="size-4" /> Stop scanning
              </Button>
            </div>
          ) : (
            <Button type="button" variant="outline" size="sm" onClick={() => setIsScanning(true)}>
              <Camera className="size-4" /> Scan barcode / QR
            </Button>
          )}
        </div>
      )}

      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <Input
          placeholder={supported ? "Or type the code manually" : "Camera scanning isn't supported in this browser — type the code"}
          value={manualValue}
          onChange={(e) => setManualValue(e.target.value)}
          className="max-w-xs"
        />
        <Button type="submit" size="sm" variant="outline">
          Use code
        </Button>
      </form>
    </div>
  )
}
