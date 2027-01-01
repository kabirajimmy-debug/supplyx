import { redirect } from "next/navigation"
import { SignUp } from "@/components/auth"
import { opsvisionConfigured } from "@/lib/opsvision-config"
import { opsRegisterUrl } from "@/lib/trial"

export default function SignUpPage() {
  // New companies register on OPSVision, where they choose their apps and pay. (Invited people
  // join through the org-invite and carrier-invite pages, not here.)
  if (opsvisionConfigured) redirect(opsRegisterUrl)
  return <SignUp />
}
