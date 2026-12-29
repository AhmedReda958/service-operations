import { ProviderMap } from "@/components/provider-map"
import { Requests } from "@/components/requests"
import { requireWorkspaceOperator } from "@/lib/server/workspace-session"

export default async function DashboardPage() {
  const { role } = await requireWorkspaceOperator()
  return (
    <div className="dashboard-grid">
      <div>
        <ProviderMap initialProviderId={null} />
      </div>
      <Requests role={role} />
    </div>
  )
}
