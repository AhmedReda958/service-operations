"use client"

import { useEffect, useMemo, useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  createMissionMapPaths,
  paintMissionMap,
  type MapViewport,
} from "@/lib/draw-mission-map"
import type { MissionMapData } from "@/lib/mission-map"
import { QueryState } from "./query-state"

const missionMapQuery = {
  queryKey: ["mission-map"],
  staleTime: Infinity,
  queryFn: async ({
    signal,
  }: {
    signal: AbortSignal
  }): Promise<MissionMapData> => {
    const response = await fetch("/maps/mission.json", { signal })
    if (!response.ok) throw new Error("The street map could not load.")
    return response.json()
  },
}

export function StreetMapCanvas({ view }: { view: MapViewport }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const query = useQuery(missionMapQuery)
  const data = query.data
  const paths = useMemo(
    () => (data ? createMissionMapPaths(data) : null),
    [data]
  )

  useEffect(() => {
    if (!canvas.current || !data || !paths || !view.width || !view.height)
      return
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    const surface = canvas.current
    const width = Math.round(view.width * ratio)
    const height = Math.round(view.height * ratio)
    if (surface.width !== width) surface.width = width
    if (surface.height !== height) surface.height = height
    const context = surface.getContext("2d")
    if (!context) return
    context.setTransform(ratio, 0, 0, ratio, 0, 0)
    paintMissionMap(context, data, paths, view)
  }, [data, paths, view])

  return (
    <>
      <canvas className="street-map-canvas" ref={canvas} aria-hidden="true" />
      {(query.isPending || query.isError) && (
        <div className="map-load-state">
          <QueryState
            loading={query.isPending}
            error={query.error}
            retry={() => void query.refetch()}
            label="street map"
          />
        </div>
      )}
    </>
  )
}
