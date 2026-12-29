"use client"

import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronRight, Map, MapPin, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { providers } from "@/lib/queries"
import { cn } from "@/lib/utils"
import { STALE_AFTER_MS, type Provider } from "@/lib/operations"
import { QueryState } from "./query-state"
import { StatusPill } from "./status"

const ageLabel = (age: number) =>
  age < 10
    ? "Just now"
    : age < 60
      ? `${age}s ago`
      : `${Math.floor(age / 60)}m ago`
const statusClass = {
  Available: "available",
  "On a job": "busy",
  Offline: "offline",
}

export function ProviderMap() {
  const query = useQuery(providers)
  const [selectedId, setSelected] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [now, setNow] = useState(0)

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const initial = setTimeout(tick, 0)
    const interval = setInterval(tick, 1_000)
    return () => {
      clearInterval(interval)
      clearTimeout(initial)
    }
  }, [])

  const data = query.data
  const selected = data?.providers.find(
    (provider) => provider.id === selectedId
  )
  const serverNow = data
    ? Date.parse(data.serverTime) + Math.max(0, now - query.dataUpdatedAt)
    : now
  const age = (provider: Provider) =>
    Math.max(0, serverNow - Date.parse(provider.updatedAt))
  const active =
    data?.providers.filter((provider) => provider.status !== "Offline")
      .length ?? 0

  return (
    <section
      className="panel map-panel"
      id="providers"
      aria-labelledby="providers-title"
    >
      <div className="panel-heading map-heading">
        <div>
          <h2 id="providers-title">Provider map</h2>
          <p>Live locations in San Francisco</p>
        </div>
        <span className="map-icon">
          <Map size={17} aria-hidden="true" />
        </span>
      </div>
      <QueryState
        loading={query.isPending}
        error={query.error}
        retry={() => void query.refetch()}
        label="providers"
      />
      {data && data.providers.length === 0 && (
        <p className="query-state">No providers are reporting locations.</p>
      )}
      {data && data.providers.length > 0 && (
        <>
          <div className="map-plot" aria-label="Interactive coordinate map">
            <div className="map-plane" style={{ transform: `scale(${zoom})` }}>
              <div className="map-water" />
              <span className="map-neighborhood map-label-west">Sunset</span>
              <span className="map-neighborhood map-label-east">Mission</span>
              <span className="map-neighborhood map-label-north">
                Hayes Valley
              </span>
              <span className="map-neighborhood map-label-south">
                Noe Valley
              </span>
              {data.providers.map((provider, index) => (
                <button
                  key={provider.id}
                  type="button"
                  aria-label={`Locate ${provider.name}`}
                  aria-pressed={selectedId === provider.id}
                  className={cn(
                    "map-marker",
                    statusClass[provider.status],
                    age(provider) >= STALE_AFTER_MS && "stale"
                  )}
                  style={{
                    left: `${((provider.location.lng + 122.462) / 0.063) * 100}%`,
                    top: `${((37.787 - provider.location.lat) / 0.046) * 100}%`,
                    transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                  }}
                  onClick={() => setSelected(provider.id)}
                  tabIndex={zoom === 1 ? 0 : -1}
                >
                  {index + 1}
                </button>
              ))}
            </div>
            <span className="map-label">
              <MapPin size={13} /> San Francisco
            </span>
            <div className="map-controls">
              <Button
                variant="outline"
                size="icon"
                aria-label="Zoom in"
                disabled={zoom >= 1.5}
                onClick={() => setZoom((value) => value + 0.25)}
              >
                <Plus />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Zoom out"
                disabled={zoom <= 1}
                onClick={() => setZoom((value) => value - 0.25)}
              >
                <Minus />
              </Button>
            </div>
            {selected && (
              <div className="map-selection" role="status">
                <strong>{selected.name}</strong>
                <span>
                  {selected.location.lat.toFixed(5)},{" "}
                  {selected.location.lng.toFixed(5)}
                </span>
              </div>
            )}
          </div>
          <div className="provider-heading">
            <h3>Providers</h3>
            <span>
              {active} active · {data.providers.length} total
            </span>
          </div>
          <ul className="provider-list">
            {data.providers.map((provider, index) => (
              <li key={provider.id}>
                <button
                  className="provider-row"
                  type="button"
                  aria-pressed={selectedId === provider.id}
                  onClick={() => {
                    setSelected(provider.id)
                    setZoom(1)
                  }}
                >
                  <span
                    className={`provider-index ${statusClass[provider.status]}`}
                  >
                    {index + 1}
                  </span>
                  <span className="provider-name">
                    <strong>{provider.name}</strong>
                    <time dateTime={provider.updatedAt}>
                      {age(provider) >= STALE_AFTER_MS ? "Stale · " : ""}
                      {ageLabel(Math.floor(age(provider) / 1_000))}
                    </time>
                  </span>
                  <StatusPill status={provider.status} />
                  <ChevronRight size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
