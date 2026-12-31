import Image from "next/image"
import Link from "next/link"
import { BrandMark } from "@/components/brand-mark"
import { Button } from "@/components/ui/button"

export default function Page() {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center gap-6 overflow-hidden px-6 text-center">
      <Image
        src="/supply-chain-hero.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,15,36,0.55)_0%,rgba(10,15,36,0.82)_60%,rgba(10,15,36,0.94)_100%)]" />

      <div className="relative z-10 flex flex-col items-center gap-6">
        <BrandMark size={56} className="shadow-[0_8px_24px_rgba(0,0,0,0.35)]" />
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-sm">Global Supply Chain Cloud</h1>
          <p className="mt-2 max-w-md text-sm text-white/80">
            Real-time visibility across procurement, logistics, manufacturing, and maintenance — one
            platform, priced to match actual usage.
          </p>
        </div>
        <div className="flex gap-3">
          <Button render={<Link href="/auth/sign-in" />} nativeButton={false}>Sign in</Button>
          <Button
            variant="outline"
            className="border-white/30 bg-white/5 text-white hover:bg-white/15 hover:text-white"
            render={<Link href="/auth/sign-up" />}
            nativeButton={false}
          >
            Create an account
          </Button>
        </div>
        <p className="text-xs text-white/50">The full marketing site is built out in a later phase.</p>
      </div>
    </div>
  )
}
