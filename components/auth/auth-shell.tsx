import type { ReactNode } from "react"
import Image from "next/image"
import { BrandMark } from "@/components/brand-mark"

interface AuthShellProps {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <section className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-16">
      <Image src="/supply-chain-hero.png" alt="" fill priority sizes="100vw" className="object-cover" />
      <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(10,15,36,0.9)_0%,rgba(17,27,58,0.75)_45%,rgba(37,99,235,0.55)_100%)]" />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <BrandMark size={44} className="shadow-[0_8px_24px_rgba(0,0,0,0.35)]" />
        </div>
        <div className="rounded-2xl border border-white/10 bg-card/95 p-8 shadow-[0_20px_50px_rgba(0,0,0,0.35)] backdrop-blur-sm">
          <h1 className="text-xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
        {footer && (
          <div className="mt-4 rounded-2xl border border-white/10 bg-card/95 p-3 text-center text-sm text-ink-muted backdrop-blur-sm">
            {footer}
          </div>
        )}
      </div>
    </section>
  )
}
