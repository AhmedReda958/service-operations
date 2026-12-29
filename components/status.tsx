import type { ProviderStatus, Status } from "@/lib/operations"

const tones = {
  Pending: "amber",
  Accepted: "blue",
  Completed: "green",
  Cancelled: "red",
  Available: "green",
  "On a job": "blue",
  Offline: "muted",
}

export function StatusPill({ status }: { status: Status | ProviderStatus }) {
  return (
    <span className={`status-pill ${tones[status]}`}>
      <span aria-hidden="true" />
      {status}
    </span>
  )
}
