import { ProviderTable } from "@/components/provider-table"
import { requireWorkspaceOperator } from "@/lib/server/workspace-session"

export const metadata = { title: "Providers | Relay" }

export default async function ProvidersPage() {
  await requireWorkspaceOperator()
  return <ProviderTable />
}
