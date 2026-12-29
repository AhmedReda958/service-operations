import missionRoutes from "../public/maps/mission-routes.json"
import { unprojectMissionPoint } from "./mission-map"

export type ProviderRouteId = keyof typeof missionRoutes.routes

const routes = Object.fromEntries(
  Object.entries(missionRoutes.routes).map(([id, edges]) => {
    let total = 0
    const segments = edges.map(({ from, to, street }) => {
      const length = Math.hypot(to[0] - from[0], to[1] - from[1])
      const start = total
      total += length
      return { from, to, street, start, length }
    })
    return [id, { segments, total }] as const
  })
)

export function positionOnStreet(id: ProviderRouteId, traveledMeters: number) {
  const { segments, total } = routes[id]
  const progress = traveledMeters % total
  const segment = segments.find(
    ({ start, length }) => progress < start + length
  )!
  const fraction = (progress - segment.start) / segment.length
  const { from, to } = segment

  return {
    location: unprojectMissionPoint({
      x: from[0] + (to[0] - from[0]) * fraction,
      y: from[1] + (to[1] - from[1]) * fraction,
    }),
    street: segment.street,
  }
}

export function hasStreetRoute(id: string): id is ProviderRouteId {
  return Object.hasOwn(routes, id)
}
