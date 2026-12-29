import { Button } from "@/components/ui/button"

export function QueryState({
  loading,
  error,
  retry,
  label,
}: {
  loading: boolean
  error: Error | null
  retry: () => void
  label: string
}) {
  if (loading)
    return (
      <div className="query-state" role="status">
        Loading {label}…
      </div>
    )
  if (error)
    return (
      <div className="query-state">
        <p role="alert">{error.message}</p>
        <Button variant="outline" onClick={retry}>
          Retry {label}
        </Button>
      </div>
    )
  return null
}
