import { queryOptions } from "@tanstack/react-query"
import { api } from "./api-client"
import type {
  ProviderSnapshot,
  RequestFilters,
  RequestPage,
  ServiceRequest,
} from "./operations"

export const requestQueries = ["requests"] as const
export const providerQueries = ["providers", "street-locations"] as const

export function requestList(filters: RequestFilters) {
  const params = new URLSearchParams({
    search: filters.search,
    status: filters.status,
    sort: filters.sort,
    order: filters.order,
    page: String(filters.page),
    pageSize: String(filters.pageSize),
  })
  return queryOptions({
    queryKey: [...requestQueries, "list", filters],
    queryFn: ({ signal }) =>
      api<RequestPage>(`/requests?${params}`, { signal }),
  })
}

export function requestDetails(id: string) {
  return queryOptions({
    queryKey: [...requestQueries, "detail", id],
    queryFn: ({ signal }) => api<ServiceRequest>(`/requests/${id}`, { signal }),
  })
}

export const providers = queryOptions({
  queryKey: providerQueries,
  queryFn: ({ signal }) => api<ProviderSnapshot>("/providers", { signal }),
})
