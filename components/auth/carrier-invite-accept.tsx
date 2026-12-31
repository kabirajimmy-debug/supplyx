"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { AuthShell } from "@/components/auth/auth-shell"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { apiFetch, ApiError } from "@/lib/api-client"
import { authClient } from "@/lib/auth-client"

const acceptSchema = z.object({ password: z.string().min(8, "Password must be at least 8 characters") })
type AcceptInput = z.infer<typeof acceptSchema>

export function CarrierInviteAccept({ userId, token }: { userId: string; token: string }) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const form = useForm<AcceptInput>({ resolver: zodResolver(acceptSchema), defaultValues: { password: "" } })

  async function onSubmit(data: AcceptInput) {
    setIsLoading(true)
    try {
      const result = await apiFetch<{ ok: true; email: string }>("/api/v1/carrier-portal/accept-invite", {
        method: "POST",
        body: JSON.stringify({ userId, token, password: data.password }),
      })

      await authClient.signIn.email(
        { email: result.email, password: data.password },
        {
          onSuccess: () => {
            toast.success("Welcome to the carrier portal")
            router.push("/carrier-portal")
          },
          onError: () => {
            toast.success("Account set up — sign in to continue")
            router.push("/auth/sign-in")
          },
        }
      )
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't set up your account")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <AuthShell title="Set up your carrier portal account" subtitle="Choose a password to finish setting up your account.">
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="••••••••" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button className="w-full" type="submit" disabled={isLoading}>
            {isLoading ? "Setting up..." : "Set password and continue"}
          </Button>
        </form>
      </Form>
    </AuthShell>
  )
}
