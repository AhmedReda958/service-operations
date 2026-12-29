import { describe, expect, it } from "vitest"
import {
  acceptEventBatch,
  type EventBatch,
  type OperationsEvent,
} from "../lib/operations"

const timestamp = "2026-01-01T12:00:00Z"
const event = (
  sequence: number,
  status: "Pending" | "Accepted" | "Cancelled"
): OperationsEvent => ({
  id: `stream-a:${sequence}`,
  type: "request",
  entityId: "SR-1040",
  sequence,
  timestamp,
  status,
})
const batch = (
  sequence: number,
  events: OperationsEvent[],
  stream = "stream-a"
): EventBatch => ({
  cursor: { stream, sequence },
  reset: false,
  events,
})

describe("event replay", () => {
  it("discards duplicates and older events before they can trigger a cache update", () => {
    const previous = { stream: "stream-a", sequence: 2 }
    const newest = event(3, "Cancelled")
    const read = acceptEventBatch(
      previous,
      batch(3, [event(2, "Accepted"), newest, newest, event(1, "Pending")])
    )
    expect(read).toEqual({
      cursor: { stream: "stream-a", sequence: 3 },
      resync: false,
      events: [newest],
    })
    expect(
      acceptEventBatch(read.cursor, batch(2, [event(2, "Accepted")]))
    ).toEqual({
      cursor: read.cursor,
      resync: false,
      events: [],
    })
  })

  it("requests an authoritative snapshot for a new stream, log gap, or explicit reset", () => {
    const previous = { stream: "stream-a", sequence: 2 }
    const missing = acceptEventBatch(
      previous,
      batch(4, [event(4, "Cancelled")])
    )
    expect(missing).toMatchObject({ resync: true, events: [] })
    expect(
      acceptEventBatch(previous, batch(4, [event(3, "Accepted")])).resync
    ).toBe(true)
    expect(acceptEventBatch(previous, batch(0, [], "stream-b")).resync).toBe(
      true
    )
    expect(
      acceptEventBatch(previous, { ...batch(3, []), reset: true }).resync
    ).toBe(true)
    expect(acceptEventBatch(null, batch(3, [])).resync).toBe(true)
  })
})
