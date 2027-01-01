"use client"

import { useContract } from "@/hooks/use-contracts"
import { ContractForm } from "@/components/procurement/contract-form"

export function ContractEdit({ id }: { id: string }) {
  const { data: contract } = useContract(id)
  if (contract.status === "TERMINATED") return <p className="text-sm text-ink-muted">A terminated contract can&apos;t be amended.</p>
  return <ContractForm contract={contract} />
}
