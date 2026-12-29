import type { ReactNode } from "react"
import { Workspace } from "@/components/workspace"
import { requireWorkspaceOperator } from "@/lib/server/workspace-session"

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode
}) {
  const operator = await requireWorkspaceOperator()
  return <Workspace operator={operator}>{children}</Workspace>
}
