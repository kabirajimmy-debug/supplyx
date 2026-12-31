"use client"

import { useState } from "react"
import { toast } from "sonner"
import { UserPlus } from "lucide-react"

import { useInviteAdminUser } from "@/hooks/use-admin-users"
import { useAdminRolesOptions } from "@/hooks/use-admin-roles"
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ApiError } from "@/lib/api-client"

export function InviteUserDialog() {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [roleId, setRoleId] = useState("")
  const { data: rolesData } = useAdminRolesOptions()
  const inviteMutation = useInviteAdminUser()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const result = await inviteMutation.mutateAsync({ name, email, roleId })
      toast.success(result.emailSent ? "Invitation sent" : "User created — email delivery isn't configured, share the invite link manually")
      setOpen(false)
      setName("")
      setEmail("")
      setRoleId("")
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't invite user")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <UserPlus className="size-4" /> Invite user
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <h2 className="text-lg font-bold text-ink">Invite a user</h2>
          <div>
            <Label htmlFor="invite-name">Name</Label>
            <Input id="invite-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <Label htmlFor="invite-email">Email</Label>
            <Input id="invite-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <Label>Role</Label>
            <Select value={roleId} onValueChange={(v) => setRoleId(String(v))}>
              <SelectTrigger>
                <SelectValue placeholder="Select a role" />
              </SelectTrigger>
              <SelectContent>
                {rolesData?.roles.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="w-full" disabled={inviteMutation.isPending || !roleId}>
            {inviteMutation.isPending ? "Sending..." : "Send invite"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
