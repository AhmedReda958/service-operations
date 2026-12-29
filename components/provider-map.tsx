"use client"

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react"
import { ChevronRight, LocateFixed, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useProviderLocations } from "@/hooks/use-provider-locations"
import { projectMissionPoint, type MapPoint } from "@/lib/mission-map"
import { STALE_AFTER_MS, type Provider } from "@/lib/operations"
import { ProviderLocationAge } from "./provider-location-age"
import { ProviderMapMarker, providerMapStatus } from "./provider-map-marker"
import { ProviderOverview } from "./provider-overview"
import { QueryState } from "./query-state"
import { StatusPill } from "./status"
import { StreetMapCanvas } from "./street-map-canvas"

const overviewCenter = { x: 0, y: 72 }
const maxZoom = 3
const zoomStep = 0.5
const keyboardPan = {
  ArrowLeft: { x: -56, y: 0 },
  ArrowRight: { x: 56, y: 0 },
  ArrowUp: { x: 0, y: -56 },
  ArrowDown: { x: 0, y: 56 },
}
const clamp = (value: number, limit: number) =>
  Math.min(limit, Math.max(-limit, value))

export function ProviderMap({
  initialProviderId,
}: {
  initialProviderId: string | null
}) {
  const { query, age } = useProviderLocations()
  const rows = query.data?.providers

  return (
    <>
      {rows && <ProviderOverview providers={rows} age={age} />}
      <section className="panel map-panel" aria-label="Provider locations">
        <QueryState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
          label="providers"
        />
        {rows?.length === 0 && (
          <p className="query-state">No providers are reporting locations.</p>
        )}
        {!!rows?.length && (
          <ProviderStreetMap
            providers={rows}
            initialProviderId={initialProviderId}
            age={age}
          />
        )}
      </section>
    </>
  )
}

function ProviderStreetMap({
  providers,
  initialProviderId,
  age,
}: {
  providers: Provider[]
  initialProviderId: string | null
  age: (provider: Provider) => number
}) {
  const [selectedId, setSelected] = useState(initialProviderId)
  const selected = providers.find((provider) => provider.id === selectedId)
  const [center, setCenter] = useState(() =>
    selected ? projectMissionPoint(selected.location) : overviewCenter
  )
  const [zoom, setZoom] = useState(1)
  const [size, setSize] = useState({ width: 0, height: 0 })
  const plot = useRef<HTMLDivElement>(null)
  const drag = useRef<{
    pointerId: number
    x: number
    y: number
    center: MapPoint
  } | null>(null)

  useEffect(() => {
    const element = plot.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize({ width, height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const view = useMemo(() => {
    const { width, height } = size
    const scale =
      Math.max(width / 1600, Math.min(width, height) / 870) * zoom || 1
    return {
      ...size,
      scale,
      center: {
        x: clamp(center.x, Math.max(0, 790 - width / (2 * scale))),
        y: clamp(center.y, Math.max(0, 740 - height / (2 * scale))),
      },
    }
  }, [center, size, zoom])

  function selectProvider(provider: Provider, focus: boolean) {
    setSelected(provider.id)
    if (focus) setCenter(projectMissionPoint(provider.location))
  }

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (
      event.button !== 0 ||
      !(
        event.target instanceof HTMLCanvasElement ||
        event.target === event.currentTarget
      )
    )
      return
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      center: view.center,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pan(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (start?.pointerId !== event.pointerId) return
    setCenter({
      x: start.center.x - (event.clientX - start.x) / view.scale,
      y: start.center.y - (event.clientY - start.y) / view.scale,
    })
  }

  return (
    <>
      <div
        className="map-plot"
        role="region"
        aria-label="Interactive street map of the Mission District"
        aria-describedby="map-pan-instructions"
        tabIndex={0}
        ref={plot}
        onPointerDown={startPan}
        onPointerMove={pan}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return
          const direction = keyboardPan[event.key as keyof typeof keyboardPan]
          if (!direction) return
          event.preventDefault()
          setCenter({
            x: view.center.x + direction.x / view.scale,
            y: view.center.y + direction.y / view.scale,
          })
        }}
      >
        <p id="map-pan-instructions" className="sr-only">
          Drag the map or use the arrow keys to pan.
        </p>
        <StreetMapCanvas view={view} />
        {providers.map((provider, index) => (
          <ProviderMapMarker
            key={provider.id}
            provider={provider}
            index={index}
            view={view}
            selected={selectedId === provider.id}
            stale={age(provider) >= STALE_AFTER_MS}
            onSelect={() => selectProvider(provider, false)}
          />
        ))}
        <div className="map-controls">
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom in"
            disabled={zoom >= maxZoom}
            onClick={() => {
              setCenter(view.center)
              setZoom(zoom + zoomStep)
            }}
          >
            <Plus />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Zoom out"
            disabled={zoom <= 1}
            onClick={() => {
              setCenter(view.center)
              setZoom(zoom - zoomStep)
            }}
          >
            <Minus />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Reset map view"
            onClick={() => {
              setCenter(overviewCenter)
              setZoom(1)
            }}
          >
            <LocateFixed />
          </Button>
        </div>
        {selected && (
          <div className="map-selection" role="status">
            <strong>{selected.name}</strong>
            <span>
              {selected.street} · {selected.status}
            </span>
          </div>
        )}
        <div className="map-attribution">
          <a href="https://www.openstreetmap.org/copyright">
            © OpenStreetMap contributors
          </a>
        </div>
      </div>
      <div className="provider-heading">
        <h2>Providers</h2>
      </div>
      <ul className="provider-list">
        {providers.map((provider, index) => (
          <li key={provider.id}>
            <button
              type="button"
              className="provider-row"
              aria-pressed={provider.id === selectedId}
              onClick={() => selectProvider(provider, true)}
            >
              <span
                className={`provider-index ${providerMapStatus[provider.status]}`}
              >
                {index + 1}
              </span>
              <span className="provider-name">
                <strong>{provider.name}</strong>
                <ProviderLocationAge
                  updatedAt={provider.updatedAt}
                  age={age(provider)}
                />
              </span>
              <StatusPill status={provider.status} />
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
