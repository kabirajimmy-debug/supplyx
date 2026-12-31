"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Plus } from "lucide-react"

import { useProductsOptions } from "@/hooks/use-products"
import { useCreateListing } from "@/hooks/use-trading-community"
import { Dialog, DialogTrigger, DialogContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ApiError } from "@/lib/api-client"

const VISIBILITY_OPTIONS = [
  { value: "COMMUNITY", label: "Community — visible to every platform organization" },
  { value: "SELECTED_PARTNERS", label: "Selected partners only" },
  { value: "PRIVATE", label: "Private — not listed" },
]

export function PublishListingDialog() {
  const [open, setOpen] = useState(false)
  const [productId, setProductId] = useState("")
  const [visibility, setVisibility] = useState("COMMUNITY")
  const [priceMin, setPriceMin] = useState("")
  const [priceMax, setPriceMax] = useState("")
  const [currency, setCurrency] = useState("USD")
  const [availableQty, setAvailableQty] = useState("")

  const { data: productsData } = useProductsOptions()
  const createMutation = useCreateListing()

  function reset() {
    setProductId("")
    setVisibility("COMMUNITY")
    setPriceMin("")
    setPriceMax("")
    setCurrency("USD")
    setAvailableQty("")
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await createMutation.mutateAsync({
        productId,
        visibility: visibility as "PRIVATE" | "COMMUNITY" | "SELECTED_PARTNERS",
        priceMin: priceMin ? Number(priceMin) : null,
        priceMax: priceMax ? Number(priceMax) : null,
        currency,
        availableQty: availableQty ? Number(availableQty) : null,
        imageUrls: [],
      })
      toast.success("Listing published")
      setOpen(false)
      reset()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn't publish listing")
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        <Plus className="size-4" /> Publish a product
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <h2 className="text-lg font-bold text-ink">Publish a product to the marketplace</h2>
          <div>
            <Label>Product</Label>
            <Select value={productId} onValueChange={(v) => setProductId(String(v))}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select one of your products" />
              </SelectTrigger>
              <SelectContent>
                {productsData?.products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Visibility</Label>
            <Select value={visibility} onValueChange={(v) => v && setVisibility(String(v))}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {VISIBILITY_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="listing-price-min">Price min</Label>
              <Input id="listing-price-min" type="number" min={0} value={priceMin} onChange={(e) => setPriceMin(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="listing-price-max">Price max</Label>
              <Input id="listing-price-max" type="number" min={0} value={priceMax} onChange={(e) => setPriceMax(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="listing-currency">Currency</Label>
              <Input id="listing-currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
            </div>
          </div>
          <div>
            <Label htmlFor="listing-qty">Available quantity</Label>
            <Input id="listing-qty" type="number" min={0} value={availableQty} onChange={(e) => setAvailableQty(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={createMutation.isPending || !productId}>
            {createMutation.isPending ? "Publishing..." : "Publish"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
