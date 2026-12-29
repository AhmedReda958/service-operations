import { describe, expect, it } from "vitest"
import map from "../public/maps/mission.json"
import missionRoutes from "../public/maps/mission-routes.json"
import { projectMissionPoint } from "../lib/mission-map"
import { hasStreetRoute, positionOnStreet } from "../lib/provider-routes"

describe("provider street circuits", () => {
  it("uses connected segments that belong to the displayed roads", () => {
    const visibleRoads = new Map(
      map.roads.map(({ id, points }) => [id, points])
    )
    for (const route of Object.values(missionRoutes.routes)) {
      for (const [index, edge] of route.entries()) {
        expect(edge.to).toEqual(route[(index + 1) % route.length].from)
        const road = visibleRoads.get(edge.way)!
        const [from, to] = [JSON.stringify(edge.from), JSON.stringify(edge.to)]
        expect(
          road.some((point, pointIndex) => {
            const current = JSON.stringify(point)
            const next = JSON.stringify(road[pointIndex + 1])
            return (
              (current === from && next === to) ||
              (current === to && next === from)
            )
          })
        ).toBe(true)
      }
    }
  })

  it("follows every segment through corners and wraps back onto the same loop", () => {
    for (const [id, route] of Object.entries(missionRoutes.routes)) {
      if (!hasStreetRoute(id)) throw new Error(`Unknown route ${id}`)
      let distance = 0
      for (const edge of route) {
        const length = Math.hypot(
          edge.to[0] - edge.from[0],
          edge.to[1] - edge.from[1]
        )
        const { location, street } = positionOnStreet(id, distance + length / 2)
        const { x, y } = projectMissionPoint(location)
        expect(x).toBeCloseTo((edge.from[0] + edge.to[0]) / 2, 5)
        expect(y).toBeCloseTo((edge.from[1] + edge.to[1]) / 2, 5)
        expect(street).toBe(edge.street)
        distance += length
      }
      expect(positionOnStreet(id, distance)).toEqual(positionOnStreet(id, 0))
    }
  })
})
