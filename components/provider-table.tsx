"use client"

import Link from "next/link"
import { MapPinned } from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useProviderLocations } from "@/hooks/use-provider-locations"
import { ProviderLocationAge } from "./provider-location-age"
import { ProviderOverview } from "./provider-overview"
import { QueryState } from "./query-state"
import { StatusPill } from "./status"

export function ProviderTable() {
  const { query, age } = useProviderLocations()
  const rows = query.data?.providers

  return (
    <>
      {rows && <ProviderOverview providers={rows} age={age} />}
      <section className="panel" aria-labelledby="provider-table-heading">
        <div className="panel-heading provider-table-heading">
          <div>
            <h2 id="provider-table-heading">All providers</h2>
            {rows && (
              <p>
                {rows.length} {rows.length === 1 ? "provider" : "providers"}
              </p>
            )}
          </div>
          <Link className="request-link" href="/providers/map">
            <MapPinned size={16} aria-hidden="true" /> Open provider map
          </Link>
        </div>
        <QueryState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
          label="providers"
        />
        {rows?.length === 0 && (
          <p className="query-state">No providers found.</p>
        )}
        {!!rows?.length && (
          <div
            className="table-scroll"
            role="region"
            aria-label="Provider table"
            tabIndex={0}
          >
            <Table aria-label="All providers">
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Provider ID</TableHead>
                  <TableHead scope="col">Provider</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col">Last location</TableHead>
                  <TableHead scope="col">Last location update</TableHead>
                  <TableHead scope="col">Map</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((provider) => (
                  <TableRow key={provider.id}>
                    <TableCell>{provider.id}</TableCell>
                    <TableCell>
                      <strong>{provider.name}</strong>
                    </TableCell>
                    <TableCell>
                      <StatusPill status={provider.status} />
                    </TableCell>
                    <TableCell>
                      <span className="provider-street">{provider.street}</span>
                      <span className="provider-coordinates">
                        {provider.location.lat.toFixed(5)},{" "}
                        {provider.location.lng.toFixed(5)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <ProviderLocationAge
                        updatedAt={provider.updatedAt}
                        age={age(provider)}
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        className="request-link"
                        href={{
                          pathname: "/providers/map",
                          query: { provider: provider.id },
                        }}
                        aria-label={`Show ${provider.name} on map`}
                      >
                        View on map
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </>
  )
}
