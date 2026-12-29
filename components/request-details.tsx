"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowDown, CircleAlert, MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { api, ApiError } from "@/lib/api-client"
import { requestDetails, requestQueries } from "@/lib/queries"
import type { Point, Role, ServiceRequest } from "@/lib/operations"
import { QueryState } from "./query-state"
import { StatusPill } from "./status"

const fullDate = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
})
const coordinate = ({ lat, lng }: Point) =>
  `${lat.toFixed(5)}, ${lng.toFixed(5)}`

export function RequestDetails({
  id,
  role,
  close,
  finalFocus,
}: {
  id: string
  role: Role
  close: () => void
  finalFocus: () => HTMLElement | null
}) {
  const query = useQuery(requestDetails(id))
  const client = useQueryClient()
  const [open, setOpen] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [cancelled, setCancelled] = useState(false)
  const mutation = useMutation({
    mutationFn: () =>
      api<ServiceRequest>(`/requests/${id}/cancel`, { method: "POST" }),
    onSuccess: async (row) => {
      await client.cancelQueries({ queryKey: requestDetails(id).queryKey })
      client.setQueryData(requestDetails(id).queryKey, row)
      setConfirming(false)
      setCancelled(true)
      await client.invalidateQueries({ queryKey: requestQueries })
    },
    onError: (error) => {
      if (
        error instanceof ApiError &&
        (error.status === 409 || error.status === 404)
      ) {
        return client.invalidateQueries({ queryKey: requestQueries })
      }
    },
  })
  const request = query.data
  const showCancel = role === "admin" && request?.status === "Pending"

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!mutation.isPending) setOpen(nextOpen)
      }}
      onOpenChangeComplete={(nextOpen) => {
        if (!nextOpen) close()
      }}
    >
      <DialogContent
        className="request-dialog"
        showCloseButton={!mutation.isPending}
        finalFocus={finalFocus}
      >
        <DialogHeader>
          <DialogTitle>Request {id}</DialogTitle>
          <DialogDescription>
            Service request details and activity.
          </DialogDescription>
        </DialogHeader>
        <QueryState
          loading={query.isPending}
          error={query.error}
          retry={() => void query.refetch()}
          label="request"
        />
        {request && (
          <>
            <dl className="detail-fields">
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusPill status={request.status} />
                </dd>
              </div>
              <div>
                <dt>Customer</dt>
                <dd>{request.customer}</dd>
              </div>
              <div>
                <dt>Assigned provider</dt>
                <dd>{request.provider ?? "Unassigned"}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>
                  <time dateTime={request.createdAt}>
                    {fullDate.format(new Date(request.createdAt))}
                  </time>
                </dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>
                  <time dateTime={request.updatedAt}>
                    {fullDate.format(new Date(request.updatedAt))}
                  </time>
                </dd>
              </div>
            </dl>
            <div className="detail-route">
              <div>
                <MapPin size={16} />
                <div>
                  <strong>Pickup coordinates</strong>
                  <span>{coordinate(request.pickup)}</span>
                </div>
              </div>
              <ArrowDown size={14} className="detail-route-arrow" />
              <div>
                <MapPin size={16} />
                <div>
                  <strong>Destination coordinates</strong>
                  <span>{coordinate(request.destination)}</span>
                </div>
              </div>
            </div>
          </>
        )}
        {cancelled && (
          <p role="status" className="notice success">
            Request cancelled.
          </p>
        )}
        {mutation.error && (
          <p role="alert" className="notice error">
            {mutation.error.message}
          </p>
        )}
        {showCancel && confirming && (
          <div className="confirm-box">
            <h3>
              <CircleAlert size={17} /> Cancel this request?
            </h3>
            <p>
              The request will move to Cancelled and can no longer be assigned.
            </p>
            <div>
              <Button
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => {
                  setConfirming(false)
                  mutation.reset()
                }}
              >
                Keep request
              </Button>
              <Button
                variant="destructive"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate()}
              >
                {mutation.isPending ? "Cancelling…" : "Confirm cancellation"}
              </Button>
            </div>
          </div>
        )}
        {showCancel && !confirming && (
          <div className="detail-footer">
            <Button
              variant="outline"
              className="cancel-action"
              onClick={() => setConfirming(true)}
            >
              Cancel request
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
