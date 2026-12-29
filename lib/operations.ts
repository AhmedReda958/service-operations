export const statuses = [
  "Pending",
  "Accepted",
  "Completed",
  "Cancelled",
] as const
export type Status = (typeof statuses)[number]
export type Role = "admin" | "viewer"
export type Operator = { name: string; email: string; role: Role }
export const roleLabels = {
  admin: "Operations Admin",
  viewer: "Read-only Viewer",
}
export type Point = { lat: number; lng: number }
export type ProviderStatus = "Available" | "On a job" | "Offline"
export type Provider = {
  id: string
  name: string
  status: ProviderStatus
  location: Point
  street: string
  traveledMeters: number
  updatedAt: string
}
export type ServiceRequest = {
  id: string
  customer: string
  provider: string | null
  status: Status
  pickup: Point
  destination: Point
  createdAt: string
  updatedAt: string
}
export const sortFields = [
  "id",
  "customer",
  "provider",
  "status",
  "createdAt",
  "updatedAt",
] as const
export type SortField = (typeof sortFields)[number]
export type RequestFilters = {
  search: string
  status: Status | "All"
  sort: SortField
  order: "asc" | "desc"
  page: number
  pageSize: number
}
export type RequestPage = {
  rows: ServiceRequest[]
  counts: Record<Status, number>
  page: number
  pageSize: number
  total: number
  pageCount: number
}

type EventBase = {
  id: string
  entityId: string
  sequence: number
  timestamp: string
}
export type OperationsEvent = EventBase &
  (
    | { type: "request"; status: Status }
    | { type: "provider"; status: ProviderStatus; location: Point }
  )
export type Cursor = { stream: string; sequence: number }
export type EventBatch = {
  cursor: Cursor
  reset: boolean
  events: OperationsEvent[]
}
export type ProviderSnapshot = {
  providers: Provider[]
  cursor: Cursor
  serverTime: string
}
export const STALE_AFTER_MS = 45_000

export function acceptEventBatch(previous: Cursor | null, batch: EventBatch) {
  if (!previous || batch.reset || previous.stream !== batch.cursor.stream) {
    return {
      cursor: batch.cursor,
      resync: true,
      events: [] as OperationsEvent[],
    }
  }
  let sequence = previous.sequence
  const events = []
  for (const event of batch.events) {
    if (event.sequence <= sequence) continue
    if (event.sequence !== sequence + 1) {
      return {
        cursor: batch.cursor,
        resync: true,
        events: [] as OperationsEvent[],
      }
    }
    events.push(event)
    sequence = event.sequence
  }
  if (sequence < batch.cursor.sequence) {
    return {
      cursor: batch.cursor,
      resync: true,
      events: [] as OperationsEvent[],
    }
  }
  return {
    cursor: { stream: previous.stream, sequence },
    resync: false,
    events,
  }
}
