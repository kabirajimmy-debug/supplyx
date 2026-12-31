"use client"

import { useState } from "react"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { authClient } from "@/lib/auth-client"
import { toast } from "sonner"

const personalInfoSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
})

type PersonalInfoInput = z.infer<typeof personalInfoSchema>

interface ProfileProps {
  user?: {
    name?: string | null
    email?: string | null
    image?: string | null
  }
  org?: {
    name: string
  } | null
  role?: {
    name: string
  } | null
}

export function Profile({ user, org, role }: ProfileProps) {
  const [isLoading, setIsLoading] = useState(false)

  const form = useForm<PersonalInfoInput>({
    resolver: zodResolver(personalInfoSchema),
    defaultValues: { name: user?.name ?? "" },
  })

  const initials =
    user?.name
      ?.split(" ")
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "U"

  async function onSubmit(data: PersonalInfoInput) {
    setIsLoading(true)
    await authClient.updateUser(
      { name: data.name },
      {
        onSuccess: () => {
          toast.success("Profile updated")
          setIsLoading(false)
        },
        onError: (ctx) => {
          toast.error(ctx.error.message)
          setIsLoading(false)
        },
      }
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Profile</h1>
        <p className="text-sm text-ink-muted">Manage your account details</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Account</CardTitle>
          <CardDescription>Your identity across Global Supply Chain Cloud</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarImage src={user?.image ?? ""} alt={user?.name ?? "User"} />
              <AvatarFallback className="bg-brand-tint text-brand-dark text-lg">{initials}</AvatarFallback>
            </Avatar>
            <div>
              <p className="text-sm font-medium text-ink">{org?.name ?? "—"}</p>
              <p className="text-xs text-ink-muted">{role?.name ?? "No role assigned"}</p>
            </div>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div>
                <FormLabel>Email</FormLabel>
                <Input type="email" value={user?.email ?? ""} disabled className="mt-1.5 bg-muted" />
                <p className="mt-1.5 text-xs text-ink-muted">Email cannot be changed directly.</p>
              </div>

              <div className="flex items-center justify-between pt-2">
                <Button variant="outline" type="button" render={<Link href="/auth/change-password" />} nativeButton={false}>
                  Change password
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Saving..." : "Save changes"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  )
}
