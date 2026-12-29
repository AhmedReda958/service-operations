import { STALE_AFTER_MS } from "@/lib/operations"

export function ProviderLocationAge({
  updatedAt,
  age,
}: {
  updatedAt: string
  age: number
}) {
  const seconds = Math.floor(age / 1_000)
  const label =
    seconds < 10
      ? "Just now"
      : seconds < 60
        ? `${seconds}s ago`
        : `${Math.floor(seconds / 60)}m ago`

  return (
    <time dateTime={updatedAt}>
      {age >= STALE_AFTER_MS ? "Stale · " : ""}
      {label}
    </time>
  )
}
