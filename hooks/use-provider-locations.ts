"use client"

import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { providers } from "@/lib/queries"
import type { Provider } from "@/lib/operations"

export function useProviderLocations() {
  const query = useQuery(providers)
  const [now, setNow] = useState(0)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const initial = setTimeout(tick, 0)
    const interval = setInterval(tick, 1_000)
    return () => {
      clearTimeout(interval)
      clearInterval(initial)
    }
  }, [])

  const serverNow = query.data
    ? Date.parse(query.data.serverTime) + Math.max(0, now - query.dataUpdatedAt)
    : now
  const age = (provider: Provider) =>
    Math.max(0, serverNow - Date.parse(provider.updatedAt))

  return { query, age }
}
