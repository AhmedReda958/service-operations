import { Requests } from "@/components/requests"
import { requireWorkspaceOperator } from "@/lib/server/workspace-session"

export default async function DashboardPage() {
  const { role } = await requireWorkspaceOperator()
  return (
    <div className="dashboard-grid">
      <Requests role={role} />
    </div>
  )
}
