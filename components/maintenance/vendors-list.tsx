"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus, Truck, Star } from "lucide-react"

import { useVendors, useCreateVendor } from "@/hooks/use-vendors"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { EmptyState } from "@/components/empty-state"

function VendorForm({ onDone }: { onDone: () => void }) {
  const createMutation = useCreateVendor()
  const [name, setName] = useState("")
  const [contactPerson, setContactPerson] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [serviceCategory, setServiceCategory] = useState("")

  async function handleSubmit() {
    if (!name.trim()) {
      toast.error("Please enter a vendor name.")
      return
    }
    try {
      await createMutation.mutateAsync({
        name,
        contactPerson: contactPerson || undefined,
        email: email || undefined,
        phone: phone || undefined,
        serviceCategory: serviceCategory || undefined,
      })
      toast.success("Vendor added")
      onDone()
    } catch {
      toast.error("Something went wrong")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">New vendor</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-3">
        <Input placeholder="Vendor name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input placeholder="Contact person" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
        <Input placeholder="Service category" value={serviceCategory} onChange={(e) => setServiceCategory(e.target.value)} />
        <Input placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Input placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </CardContent>
      <CardContent className="flex justify-end gap-2 pt-0">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={handleSubmit} disabled={createMutation.isPending}>
          {createMutation.isPending ? "Saving..." : "Add vendor"}
        </Button>
      </CardContent>
    </Card>
  )
}

export function VendorsList() {
  const { data } = useVendors()
  const [showForm, setShowForm] = useState(false)

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        {!showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus className="size-4" /> Add vendor
          </Button>
        )}
      </div>
      {showForm && <VendorForm onDone={() => setShowForm(false)} />}

      {data.vendors.length === 0 ? (
        <EmptyState icon={Truck} title="No vendors yet" description="Add external service providers to assign them to work orders." />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Work orders</th>
                <th className="px-4 py-3">Rating</th>
              </tr>
            </thead>
            <tbody>
              {data.vendors.map((v) => (
                <tr key={v.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 font-medium text-ink">{v.name}</td>
                  <td className="px-4 py-3 text-ink-muted">{v.serviceCategory ?? "—"}</td>
                  <td className="px-4 py-3 text-ink-muted">{v.email ?? v.contactPerson ?? "—"}</td>
                  <td className="px-4 py-3 tabular-nums text-ink-muted">{v._count.workOrders}</td>
                  <td className="px-4 py-3">
                    {v.performanceRating != null ? (
                      <span className="flex items-center gap-1 text-ink-muted">
                        <Star className="size-3.5 fill-warning text-warning" /> {v.performanceRating.toFixed(1)}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
