import { randomUUID } from "node:crypto"
import { positionOnStreet, type ProviderRouteId } from "../provider-routes"
import {
  sortFields,
  statuses,
  type EventBatch,
  type OperationsEvent,
  type Point,
  type Provider,
  type ProviderSnapshot,
  type ProviderStatus,
  type RequestFilters,
  type RequestPage,
  type ServiceRequest,
} from "../operations"

const names = [
  "Maya Bennett",
  "Leo Brooks",
  "Nora Chen",
  "Elias Davis",
  "Amara Ellis",
  "Jules Flores",
  "Sam Gonzales",
  "Ivy Hassan",
  "Milo Ito",
  "Lina James",
  "Avery Kim",
  "Remy Lewis",
]
const providerSeeds = [
  ["P-1", "Jordan Lee", "Available", 44],
  ["P-2", "Riley Morgan", "On a job", 60],
  ["P-3", "Casey Park", "Available", 48],
  ["P-4", "Taylor Shaw", "On a job", 56],
  ["P-5", "Alex Rivera", "Available", 40],
  ["P-6", "Jamie Cole", "Offline", 0],
] as const satisfies readonly (readonly [
  ProviderRouteId,
  string,
  ProviderStatus,
  number,
])[]
const interval = 8_000
const historyLimit = 100
const iso = (time: number) => new Date(time).toISOString()
const point = (lat: number, lng: number): Point => ({
  lat: Number(lat.toFixed(5)),
  lng: Number(lng.toFixed(5)),
})

export function parseFilters(params: URLSearchParams): RequestFilters {
  const status =
    statuses.find((value) => value === params.get("status")) ?? "All"
  const sort =
    sortFields.find((value) => value === params.get("sort")) ?? "createdAt"
  const positive = (key: string, fallback: number) => {
    const value = Number(params.get(key))
    return Number.isSafeInteger(value) && value > 0 ? value : fallback
  }
  return {
    search: (params.get("search") ?? "").trim().slice(0, 100),
    status,
    sort,
    order: params.get("order") === "asc" ? "asc" : "desc",
    page: positive("page", 1),
    pageSize: Math.min(positive("pageSize", 8), 50),
  }
}

type EventChange =
  | { type: "request"; status: ServiceRequest["status"] }
  | { type: "provider"; status: ProviderStatus; location: Point }

export function createOperationsStore(clock = Date.now, simulate = true) {
  const start = clock()
  const stream = randomUUID()
  let lastTick = start
  let tick = 0
  let sequence = 0
  const history: OperationsEvent[] = []
  const providers = providerSeeds.map(
    ([id, name, status], index): Provider => ({
      id,
      name,
      status,
      ...positionOnStreet(id, 0),
      traveledMeters: 0,
      updatedAt: iso(start - (status === "Offline" ? 95_000 : index * 2_500)),
    })
  )
  const requests = new Map(
    Array.from({ length: 40 }, (_, index) => {
      const status =
        index < 12
          ? "Pending"
          : index < 20
            ? "Accepted"
            : index < 35
              ? "Completed"
              : "Cancelled"
      const created = start - (index * 19 + 3) * 60_000
      const row: ServiceRequest = {
        id: `SR-${1040 - index}`,
        customer: names[index % names.length],
        provider:
          status === "Completed" || status === "Accepted"
            ? providerSeeds[index % 5][1]
            : null,
        status,
        pickup: point(
          37.752 + ((index * 7) % 31) / 1_000,
          -122.449 + ((index * 11) % 41) / 1_000
        ),
        destination: point(
          37.752 + ((index * 13) % 31) / 1_000,
          -122.449 + ((index * 17) % 41) / 1_000
        ),
        createdAt: iso(created),
        updatedAt: iso(status === "Pending" ? created : created + 10 * 60_000),
      }
      return [row.id, row] as const
    })
  )

  function record(entityId: string, timestamp: string, change: EventChange) {
    sequence += 1
    history.push({
      ...change,
      id: `${stream}:${sequence}`,
      sequence,
      entityId,
      timestamp,
    })
    if (history.length > historyLimit) history.shift()
  }

  function advance() {
    const now = clock()
    if (!simulate || now - lastTick < interval) return
    lastTick = now
    tick += 1
    const timestamp = iso(now)
    for (const [index, provider] of providers.entries()) {
      if (provider.status === "Offline") continue
      const [id, , , distancePerTick] = providerSeeds[index]
      provider.traveledMeters += distancePerTick
      Object.assign(provider, positionOnStreet(id, provider.traveledMeters), {
        updatedAt: timestamp,
      })
      record(provider.id, timestamp, {
        type: "provider",
        status: provider.status,
        location: provider.location,
      })
    }
    if (tick % 3 !== 0) return
    const current = Array.from(requests.values())
      .reverse()
      .find((row) =>
        tick % 6 === 0 ? row.status === "Accepted" : row.status === "Pending"
      )
    if (!current) return
    current.status = current.status === "Pending" ? "Accepted" : "Completed"
    current.provider ??= providerSeeds[tick % 5][1]
    current.updatedAt = timestamp
    record(current.id, timestamp, { type: "request", status: current.status })
  }

  return {
    list(filters: RequestFilters): RequestPage {
      advance()
      const counts = { Pending: 0, Accepted: 0, Completed: 0, Cancelled: 0 }
      const search = filters.search.toLowerCase()
      const rows = Array.from(requests.values()).filter((row) => {
        counts[row.status] += 1
        return (
          (filters.status === "All" || row.status === filters.status) &&
          [row.id, row.customer, row.provider].some((value) =>
            value?.toLowerCase().includes(search)
          )
        )
      })
      rows.sort((a, b) => {
        const result = (a[filters.sort] ?? "").localeCompare(
          b[filters.sort] ?? ""
        )
        return (
          (filters.order === "asc" ? result : -result) ||
          a.id.localeCompare(b.id)
        )
      })
      const total = rows.length
      const pageCount = Math.ceil(total / filters.pageSize)
      const page = Math.min(filters.page, Math.max(1, pageCount))
      const offset = (page - 1) * filters.pageSize
      return {
        rows: structuredClone(rows.slice(offset, offset + filters.pageSize)),
        counts,
        page,
        pageSize: filters.pageSize,
        total,
        pageCount,
      }
    },
    get(id: string) {
      advance()
      const row = requests.get(id)
      return row && structuredClone(row)
    },
    cancel(id: string) {
      advance()
      const row = requests.get(id)
      if (!row) return { status: 404 as const, message: "Request not found." }
      if (row.status !== "Pending")
        return {
          status: 409 as const,
          message: "Only pending requests can be cancelled.",
        }
      row.status = "Cancelled"
      row.updatedAt = iso(clock())
      record(id, row.updatedAt, { type: "request", status: row.status })
      return { status: 200 as const, request: structuredClone(row) }
    },
    providers(): ProviderSnapshot {
      advance()
      return {
        providers: structuredClone(providers),
        cursor: { stream, sequence },
        serverTime: iso(clock()),
      }
    },
    events(previousStream: string | null, after: number): EventBatch {
      advance()
      const first = history[0]?.sequence ?? sequence + 1
      const reset =
        previousStream !== stream || after < first - 1 || after > sequence
      return {
        cursor: { stream, sequence },
        reset,
        events: reset
          ? []
          : structuredClone(history.filter((event) => event.sequence > after)),
      }
    },
  }
}

const processState = globalThis as typeof globalThis & {
  streetOperationsStore?: ReturnType<typeof createOperationsStore>
}
export const store = (processState.streetOperationsStore ??=
  createOperationsStore(Date.now, process.env.RELAY_SIMULATOR !== "off"))
