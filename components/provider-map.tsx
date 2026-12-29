"use client"

import { useState } from "react"
import { ChevronRight, MapPin, Minus, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useProviderLocations } from "@/hooks/use-provider-locations"
import { cn } from "@/lib/utils"
import { STALE_AFTER_MS } from "@/lib/operations"
import { ProviderLocationAge } from "./provider-location-age"
import { QueryState } from "./query-state"
import { StatusPill } from "./status"

const statusClass = {
  Available: "available",
  "On a job": "busy",
  Offline: "offline",
}

export function ProviderMap({
  initialProviderId,
}: {
  initialProviderId: string | null
}) {
  const { query, age } = useProviderLocations()
  const [selectedId, setSelected] = useState(initialProviderId)
  const [zoom, setZoom] = useState(1)
  const data = query.data
  const selected = data?.providers.find(
    (provider) => provider.id === selectedId
  )
  const active =
    data?.providers.filter((provider) => provider.status !== "Offline")
      .length ?? 0

  return (
    <section
      className="panel map-panel"
      id="providers"
      aria-label="Provider locations"
    >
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
      )}
    </section>
  )
}
