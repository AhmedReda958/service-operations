"use client"

import { useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api-client"
import {
  acceptEventBatch,
  type Cursor,
  type EventBatch,
} from "@/lib/operations"
import { providerQueries, requestQueries } from "@/lib/queries"

export type Connection = "Connecting" | "Live" | "Reconnecting" | "Offline"
const pollInterval = 4_000

export function useOperationsFeed() {
  const client = useQueryClient()
  const [connection, setConnection] = useState<Connection>("Connecting")

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    let cursor: Cursor | null = null
    let needsSnapshot = true
    let polling = false

    async function refresh(
      queryKey: typeof requestQueries | typeof providerQueries
    ) {
      await client.cancelQueries({ queryKey })
      await client.invalidateQueries({ queryKey }, { throwOnError: true })
    }

    async function poll() {
      if (polling || controller.signal.aborted) return
      clearTimeout(timer)
      if (!navigator.onLine) {
        setConnection("Offline")
        return
      }
      polling = true
      try {
        const params = new URLSearchParams()
        if (cursor) {
          params.set("stream", cursor.stream)
          params.set("after", String(cursor.sequence))
        }
        const batch = await api<EventBatch>(`/events?${params}`, {
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(8_000),
          ]),
        })
        if (controller.signal.aborted) return
        const update = acceptEventBatch(cursor, batch)
        const resync = needsSnapshot || update.resync
        if (resync || update.events.length) {
          await Promise.all([
            resync || update.events.some((event) => event.type === "request")
              ? refresh(requestQueries)
              : null,
            resync || update.events.some((event) => event.type === "provider")
              ? refresh(providerQueries)
              : null,
          ])
        }
        if (controller.signal.aborted) return
        cursor = update.cursor
        needsSnapshot = !navigator.onLine
        setConnection(needsSnapshot ? "Offline" : "Live")
      } catch {
        if (controller.signal.aborted) return
        needsSnapshot = true
        setConnection(navigator.onLine ? "Reconnecting" : "Offline")
      } finally {
        polling = false
        if (!controller.signal.aborted && navigator.onLine)
          timer = setTimeout(poll, pollInterval)
      }
    }

    function offline() {
      clearTimeout(timer)
      needsSnapshot = true
      setConnection("Offline")
    }
    function online() {
      setConnection("Reconnecting")
      void poll()
    }
    function resume() {
      if (document.visibilityState === "visible") void poll()
    }

    window.addEventListener("online", online)
    window.addEventListener("offline", offline)
    document.addEventListener("visibilitychange", resume)
    // Let the initial queries paint independently before the first snapshot check.
    timer = setTimeout(poll, 500)
    return () => {
      controller.abort()
      clearTimeout(timer)
      window.removeEventListener("online", online)
      window.removeEventListener("offline", offline)
      document.removeEventListener("visibilitychange", resume)
    }
  }, [client])

  return connection
}
