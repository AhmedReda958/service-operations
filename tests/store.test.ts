import { describe, expect, it } from "vitest"
import { parseFilters, createOperationsStore } from "../lib/server/store"

const epoch = Date.parse("2026-01-01T12:00:00Z")

describe("operations store", () => {
  it("seeds all statuses and filters, sorts, and paginates on the server", () => {
    const store = createOperationsStore(() => epoch)
    const filters = (query: string) => parseFilters(new URLSearchParams(query))
    const all = store.list(filters(""))
    expect(all.counts).toEqual({
      Pending: 12,
      Accepted: 8,
      Completed: 15,
      Cancelled: 5,
    })
    expect(all).toMatchObject({ total: 40, pageCount: 5, page: 1 })
    const first = store.list(
      filters("status=Pending&sort=id&order=asc&pageSize=4")
    )
    const next = store.list(
      filters("status=Pending&sort=id&order=asc&pageSize=4&page=2")
    )
    expect(first.rows.map(({ id }) => id)).toEqual([
      "SR-1029",
      "SR-1030",
      "SR-1031",
      "SR-1032",
    ])
    expect(next.rows.map(({ id }) => id)).toEqual([
      "SR-1033",
      "SR-1034",
      "SR-1035",
      "SR-1036",
    ])
    expect(store.list(filters("search=maya%20bennett&page=999"))).toMatchObject(
      { total: 4, page: 1 }
    )
    expect(store.list(filters("search=does-not-exist"))).toMatchObject({
      total: 0,
      pageCount: 0,
      rows: [],
    })
  })

  it("limits invalid query parameters to safe defaults and bounds", () => {
    expect(
      parseFilters(
        new URLSearchParams(
          "status=invalid&sort=__proto__&order=nope&page=-5&pageSize=1000"
        )
      )
    ).toMatchObject({
      status: "All",
      sort: "createdAt",
      order: "desc",
      page: 1,
      pageSize: 50,
    })
  })

  it("cancels a pending request once and records a single authoritative event", () => {
    const store = createOperationsStore(() => epoch)
    const { cursor } = store.providers()
    expect(store.cancel("missing").status).toBe(404)
    expect(store.cancel("SR-1001").status).toBe(409)
    expect(store.cancel("SR-1040")).toMatchObject({
      status: 200,
      request: { status: "Cancelled" },
    })
    expect(store.cancel("SR-1040").status).toBe(409)
    expect(store.get("SR-1040")?.status).toBe("Cancelled")
    expect(store.list(parseFilters(new URLSearchParams())).counts.Pending).toBe(
      11
    )
    const batch = store.events(cursor.stream, cursor.sequence)
    expect(batch.events).toMatchObject([
      { entityId: "SR-1040", sequence: 1, status: "Cancelled" },
    ])
  })

  it("simulates provider motion and request transitions with matching snapshots", () => {
    let now = epoch
    const store = createOperationsStore(() => now)
    const initial = store.providers()
    expect(initial.providers).toHaveLength(6)
    for (let tick = 1; tick <= 3; tick += 1) {
      now = epoch + tick * 8_000
      store.providers()
    }
    const fresh = store.providers()
    const batch = store.events(initial.cursor.stream, initial.cursor.sequence)
    expect(fresh.providers[0].location).not.toEqual(
      initial.providers[0].location
    )
    expect(fresh.providers[5]).toEqual(initial.providers[5])
    const providerEvent = batch.events.findLast(
      ({ entityId }) => entityId === fresh.providers[0].id
    )
    expect(providerEvent).toMatchObject({
      location: fresh.providers[0].location,
      timestamp: fresh.providers[0].updatedAt,
    })
    expect(batch.events.at(-1)).toMatchObject({
      type: "request",
      entityId: "SR-1029",
      status: "Accepted",
    })
    expect(store.get("SR-1029")?.status).toBe("Accepted")
    expect(store.events("old-process", fresh.cursor.sequence).reset).toBe(true)
    for (let tick = 4; tick <= 27; tick += 1) {
      now = epoch + tick * 8_000
      store.providers()
    }
    expect(store.events(initial.cursor.stream, 0).reset).toBe(true)
  })
})
