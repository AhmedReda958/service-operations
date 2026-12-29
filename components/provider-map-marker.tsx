"use client"

import { useEffect, useRef, useState } from "react"
import { CarFront } from "lucide-react"
import { cn } from "@/lib/utils"
import { projectMissionPoint } from "@/lib/mission-map"
import { screenPoint, type MapViewport } from "@/lib/draw-mission-map"
import { hasStreetRoute, positionOnStreet } from "@/lib/provider-routes"
import type { Provider } from "@/lib/operations"

export const providerMapStatus = {
  Available: "available",
  "On a job": "busy",
  Offline: "offline",
}

export function ProviderMapMarker({
  provider,
  index,
  selected,
  stale,
  view,
  onSelect,
}: {
  provider: Provider
  index: number
  selected: boolean
  stale: boolean
  view: MapViewport
  onSelect: () => void
}) {
  const target = provider.traveledMeters
  const [distance, setDistance] = useState(target)
  const lastDistance = useRef(target)

  useEffect(() => {
    const from = lastDistance.current
    if (from === target) return

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    const duration =
      !reducedMotion && target > from && target - from <= 160 ? 1_200 : 0
    let start: number | undefined
    let frame: number
    const advance = (time: number) => {
      start ??= time
      const elapsed = duration ? Math.min(1, (time - start) / duration) : 1
      lastDistance.current = from + (target - from) * elapsed
      setDistance(lastDistance.current)
      if (elapsed < 1) frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [target])

  const location = hasStreetRoute(provider.id)
    ? positionOnStreet(provider.id, distance).location
    : provider.location
  const { x, y } = screenPoint(projectMissionPoint(location), view)
  if (x < 0 || y < 0 || x > view.width || y > view.height) return null

  return (
    <button
      type="button"
      aria-label={`Locate ${provider.name}`}
      aria-pressed={selected}
      className={cn(
        "map-marker",
        providerMapStatus[provider.status],
        stale && "stale"
      )}
      style={{ left: x, top: y }}
      onClick={onSelect}
    >
      <CarFront size={13} aria-hidden="true" />
      {index + 1}
    </button>
  )
}
