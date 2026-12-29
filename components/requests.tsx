"use client"

import { useMemo, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table"
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
  Inbox,
  Search,
  Truck,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { requestList } from "@/lib/queries"
import {
  statuses,
  type RequestFilters,
  type Role,
  type ServiceRequest,
  type SortField,
} from "@/lib/operations"
import { QueryState } from "./query-state"
import { RequestDetails } from "./request-details"
import { StatusPill } from "./status"

const icons = {
  Pending: Clock3,
  Accepted: Truck,
  Completed: CircleCheck,
  Cancelled: XCircle,
}
const date = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
})
const emptyRows: ServiceRequest[] = []
const defaultFilters: RequestFilters = {
  search: "",
  status: "All",
  sort: "createdAt",
  order: "desc",
  page: 1,
  pageSize: 8,
}

function displayDate(value: string) {
  return <time dateTime={value}>{date.format(new Date(value))}</time>
}

export function Requests({ role }: { role: Role }) {
  const [filters, setFilters] = useState(defaultFilters)
  const [selected, setSelected] = useState<string | null>(null)
  const lastTrigger = useRef<HTMLButtonElement>(null)
  const searchInput = useRef<HTMLInputElement>(null)
  const query = useQuery(requestList(filters))

  function change(patch: Partial<RequestFilters>) {
    setFilters((current) => ({ ...current, page: 1, ...patch }))
  }

  const columns = useMemo<ColumnDef<ServiceRequest>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Request ID",
        cell: ({ row }) => (
          <button
            className="request-link"
            type="button"
            onClick={(event) => {
              lastTrigger.current = event.currentTarget
              setSelected(row.original.id)
            }}
          >
            {row.original.id}
            <ArrowUpRight size={12} aria-hidden="true" />
          </button>
        ),
      },
      {
        accessorKey: "customer",
        header: "Customer",
        cell: ({ row }) => <strong>{row.original.customer}</strong>,
      },
      {
        accessorKey: "provider",
        header: "Provider",
        cell: ({ row }) =>
          row.original.provider ?? (
            <span className="unassigned">Unassigned</span>
          ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill status={row.original.status} />,
      },
      {
        accessorKey: "createdAt",
        header: "Created",
        cell: ({ row }) => displayDate(row.original.createdAt),
      },
      {
        accessorKey: "updatedAt",
        header: "Last updated",
        cell: ({ row }) => displayDate(row.original.updatedAt),
      },
    ],
    []
  )

  // TanStack Table owns the column and row model; the API owns data transforms.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: query.data?.rows ?? emptyRows,
    columns,
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    manualFiltering: true,
    manualPagination: true,
    manualSorting: true,
  })

  const data = query.data
  const start = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0
  const end = data ? Math.min(data.page * data.pageSize, data.total) : 0

  return (
    <>
      <section className="summary-grid" aria-label="Request status totals">
        {statuses.map((status) => {
          const Icon = icons[status]
          const active = filters.status === status
          return (
            <button
              key={status}
              className={`summary-card summary-${status.toLowerCase()}`}
              type="button"
              aria-pressed={active}
              aria-label={`${status} requests: ${data?.counts[status] ?? "unavailable"}`}
              onClick={() => change({ status: active ? "All" : status })}
            >
              <span className="summary-icon">
                <Icon size={17} />
              </span>
              <span className="summary-label">{status}</span>
              <strong>{data?.counts[status] ?? "–"}</strong>
            </button>
          )
        })}
      </section>
      <section
        className="panel request-panel"
        id="requests"
        aria-labelledby="requests-title"
      >
        <div className="panel-heading">
          <div>
            <h2 id="requests-title">Service requests</h2>
            <p>
              Search requests, check their status, or open a request for
              details.
            </p>
          </div>
        </div>
        <div className="table-toolbar">
          <div className="search-wrap">
            <Search size={16} aria-hidden="true" />
            <Input
              ref={searchInput}
              aria-label="Search requests"
              placeholder="Search ID, customer, or provider…"
              maxLength={100}
              value={filters.search}
              onChange={(event) => change({ search: event.target.value })}
            />
          </div>
          <select
            aria-label="Filter by status"
            className="status-filter"
            value={filters.status}
            onChange={(event) =>
              change({ status: event.target.value as RequestFilters["status"] })
            }
          >
            <option value="All">All statuses</option>
            {statuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </div>
        <QueryState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
          label="requests"
        />
        {data && (
          <>
            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Service requests table"
            >
              <Table aria-label="Service requests">
                <TableHeader>
                  {table.getHeaderGroups().map((group) => (
                    <TableRow key={group.id}>
                      {group.headers.map((header) => {
                        const sorted = filters.sort === header.id
                        const Icon = !sorted
                          ? ArrowDownUp
                          : filters.order === "asc"
                            ? ArrowUp
                            : ArrowDown
                        return (
                          <TableHead
                            key={header.id}
                            aria-sort={
                              sorted
                                ? filters.order === "asc"
                                  ? "ascending"
                                  : "descending"
                                : undefined
                            }
                          >
                            <button
                              className="sort-button"
                              type="button"
                              onClick={() =>
                                change({
                                  sort: header.id as SortField,
                                  order:
                                    sorted && filters.order === "asc"
                                      ? "desc"
                                      : "asc",
                                })
                              }
                            >
                              {flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                              <Icon size={13} aria-hidden="true" />
                            </button>
                          </TableHead>
                        )
                      })}
                    </TableRow>
                  ))}
                </TableHeader>
                <TableBody>
                  {table.getRowModel().rows.map((row) => (
                    <TableRow key={row.id}>
                      {row.getVisibleCells().map((cell) => (
                        <TableCell key={cell.id}>
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                  {!data.total && (
                    <TableRow>
                      <TableCell colSpan={columns.length}>
                        <div className="empty-state">
                          <Inbox size={24} />
                          <strong>No requests found</strong>
                          <p>Try a different search or clear your filters.</p>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setFilters(defaultFilters)}
                          >
                            Clear filters
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <footer className="table-footer">
              <p aria-live="polite">
                {data.total
                  ? `${start}–${end} of ${data.total} requests`
                  : "0 requests"}
              </p>
              <div className="pagination">
                <Button
                  aria-label="Previous page"
                  variant="outline"
                  size="icon"
                  disabled={data.page <= 1}
                  onClick={() => change({ page: data.page - 1 })}
                >
                  <ChevronLeft />
                </Button>
                <span>
                  Page {data.page} of {Math.max(data.pageCount, 1)}
                </span>
                <Button
                  aria-label="Next page"
                  variant="outline"
                  size="icon"
                  disabled={data.page >= data.pageCount}
                  onClick={() => change({ page: data.page + 1 })}
                >
                  <ChevronRight />
                </Button>
              </div>
            </footer>
          </>
        )}
      </section>
      {selected && (
        <RequestDetails
          id={selected}
          role={role}
          close={() => setSelected(null)}
          finalFocus={() =>
            lastTrigger.current?.isConnected
              ? lastTrigger.current
              : searchInput.current
          }
        />
      )}
    </>
  )
}
