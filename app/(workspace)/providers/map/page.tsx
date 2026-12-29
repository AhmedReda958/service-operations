import { ProviderMap } from "@/components/provider-map"
import { requireWorkspaceOperator } from "@/lib/server/workspace-session"

export const metadata = { title: "Provider map | Relay" }

export default async function ProviderMapPage({
  searchParams,
}: {
  searchParams: Promise<{ provider?: string | string[] }>
}) {
  const [, { provider }] = await Promise.all([
    requireWorkspaceOperator(),
    searchParams,
  ])
  const selectedId = typeof provider === "string" ? provider : null
  return <ProviderMap key={selectedId} initialProviderId={selectedId} />
}
