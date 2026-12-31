"use client"

import { toast } from "sonner"
import { Package, Trash2 } from "lucide-react"

import { useOwnListings, useDeleteListing, useUpdateListing, type MarketplaceListing } from "@/hooks/use-trading-community"
import { StatusBadge, type StatusTone } from "@/components/status-badge"
import { EmptyState } from "@/components/empty-state"
import { Button } from "@/components/ui/button"
import { PublishListingDialog } from "@/components/trading-community/publish-listing-dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

const VISIBILITY_TONE: Record<string, StatusTone> = {
  PRIVATE: "faint",
  COMMUNITY: "success",
  SELECTED_PARTNERS: "info",
}

const VISIBILITY_LABEL: Record<string, string> = {
  PRIVATE: "Private",
  COMMUNITY: "Community",
  SELECTED_PARTNERS: "Selected partners",
}

function ListingRow({ listing }: { listing: MarketplaceListing }) {
  const updateMutation = useUpdateListing(listing.id)
  const deleteMutation = useDeleteListing()

  async function handleVisibilityChange(value: string) {
    try {
      await updateMutation.mutateAsync({ visibility: value as "PRIVATE" | "COMMUNITY" | "SELECTED_PARTNERS" })
      toast.success("Visibility updated")
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  async function handleDelete() {
    try {
      await deleteMutation.mutateAsync(listing.id)
      toast.success("Listing removed")
    } catch {
      toast.error("Something went wrong — please try again")
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-0">
      <div>
        <p className="font-medium text-ink">{listing.product.name}</p>
        <p className="text-xs text-ink-faint">
          {listing.product.sku}
          {listing.priceMin || listing.priceMax ? ` · ${listing.currency ?? ""} ${listing.priceMin ?? "?"}–${listing.priceMax ?? "?"}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge label={VISIBILITY_LABEL[listing.visibility]} tone={VISIBILITY_TONE[listing.visibility]} />
        <Select value={listing.visibility} onValueChange={(v) => v && handleVisibilityChange(String(v))}>
          <SelectTrigger className="w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="COMMUNITY">Community</SelectItem>
            <SelectItem value="SELECTED_PARTNERS">Selected partners</SelectItem>
            <SelectItem value="PRIVATE">Private</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="ghost" size="icon" onClick={handleDelete} disabled={deleteMutation.isPending}>
          <Trash2 className="size-4 text-danger" />
        </Button>
      </div>
    </div>
  )
}

export function ListingsManager() {
  const { data } = useOwnListings()

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <PublishListingDialog />
      </div>

      {data.listings.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products published yet"
          description="Publish one of your products to the Trading Community marketplace so other organizations can discover and request a quote for it."
          action={<PublishListingDialog />}
        />
      ) : (
        <div className="rounded-xl border border-border">
          {data.listings.map((listing) => (
            <ListingRow key={listing.id} listing={listing} />
          ))}
        </div>
      )}
    </div>
  )
}
