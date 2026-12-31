import type { NextConfig } from "next"

// Baseline security headers applied to every response. Deliberately not
// including Content-Security-Policy here — this app loads Geoapify map
// tiles/styles, Resend-sent emails, Stripe, and several other third-party
// origins, and a CSP tight enough to matter but wrong in even one directive
// silently breaks those instead of erroring loudly; it needs its own
// dedicated pass with real browser testing against every integration,
// not a guess bundled into an unrelated change.
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" }, // this app has no legitimate reason to be iframed — blocks clickjacking
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    // camera is genuinely used (components/barcode-scanner.tsx) — everything
    // else this app never touches is explicitly denied rather than left default.
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), midi=(), magnetometer=(), gyroscope=()",
  },
  // Only enforced by browsers over HTTPS, so safe to always send — protects
  // the eventual production domain from downgrade/SSL-stripping attacks.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
]

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
}

export default nextConfig
