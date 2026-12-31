import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { acceptCarrierInvite } from "@/lib/carrier-invite"

/** Public — the whole point is that the invitee has no session yet. Identity is proven by possessing the emailed token, not by being logged in. */
const bodySchema = z.object({
  userId: z.string().min(1),
  token: z.string().min(1),
  password: z.string().min(8, "Password must be at least 8 characters"),
})

export async function POST(request: NextRequest) {
  try {
    const { userId, token, password } = bodySchema.parse(await request.json())
    const user = await acceptCarrierInvite(userId, token, password)
    return NextResponse.json({ ok: true, email: user.email })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: "Invalid request", issues: error.issues }, { status: 400 })
    }
    const message = error instanceof Error ? error.message : "Couldn't complete setup"
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
