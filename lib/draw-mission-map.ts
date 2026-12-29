import type { MapPoint, MissionMapData, MissionRoad } from "./mission-map"

export type MapViewport = {
  width: number
  height: number
  center: MapPoint
  scale: number
}

export const screenPoint = ({ x, y }: MapPoint, view: MapViewport) => ({
  x: (x - view.center.x) * view.scale + view.width / 2,
  y: (y - view.center.y) * view.scale + view.height / 2,
})

function addShape(path: Path2D, points: [number, number][], closed = false) {
  const [first, ...rest] = points
  if (!first) return
  path.moveTo(...first)
  for (const point of rest) path.lineTo(...point)
  if (closed) path.closePath()
}

export function createMissionMapPaths(data: MissionMapData) {
  const buildings = new Path2D()
  const parks = new Path2D()
  const roads = [new Path2D(), new Path2D(), new Path2D()]
  for (const footprint of data.buildings) addShape(buildings, footprint, true)
  for (const park of data.parks) addShape(parks, park.points, true)
  for (const road of data.roads) addShape(roads[road.rank], road.points)
  return { buildings, parks, roads }
}

function labelStreet(
  road: MissionRoad,
  view: MapViewport,
  context: CanvasRenderingContext2D,
  labels: Map<string, MapPoint[]>
) {
  if (!road.name) return
  let best: { x: number; y: number; angle: number; length: number } | undefined
  for (let index = 1; index < road.points.length; index += 1) {
    const [ax, ay] = road.points[index - 1]
    const [bx, by] = road.points[index]
    const start = screenPoint({ x: ax, y: ay }, view)
    const end = screenPoint({ x: bx, y: by }, view)
    const x = (start.x + end.x) / 2
    const y = (start.y + end.y) / 2
    if (x < 24 || y < 20 || x > view.width - 25 || y > view.height - 22)
      continue
    const length = Math.hypot(end.x - start.x, end.y - start.y)
    if (length > (best?.length ?? 0)) {
      const angle = Math.atan2(end.y - start.y, end.x - start.x)
      best = {
        x,
        y,
        length,
        angle:
          Math.abs(angle) > Math.PI / 2
            ? angle - Math.sign(angle) * Math.PI
            : angle,
      }
    }
  }
  const name = road.name.replace(/ Street$/, " St").replace(/ Avenue$/, " Ave")
  if (
    !best ||
    best.length < Math.max(25, context.measureText(name).width * 0.58)
  )
    return
  const { x, y, angle } = best
  const prior = labels.get(name) ?? []
  if (prior.some((point) => Math.hypot(point.x - x, point.y - y) < 150)) return
  if (
    Array.from(labels.values()).some((positions) =>
      positions.some(
        (point) => Math.abs(point.x - x) < 40 && Math.abs(point.y - y) < 15
      )
    )
  )
    return
  labels.set(name, [...prior, { x, y }])

  context.save()
  context.translate(x, y)
  context.rotate(angle)
  context.strokeText(name, 0, 0)
  context.fillText(name, 0, 0)
  context.restore()
}

export function paintMissionMap(
  context: CanvasRenderingContext2D,
  data: MissionMapData,
  paths: ReturnType<typeof createMissionMapPaths>,
  view: MapViewport
) {
  context.fillStyle = "#eeeae1"
  context.fillRect(0, 0, view.width, view.height)
  context.save()
  const origin = screenPoint({ x: 0, y: 0 }, view)
  context.translate(origin.x, origin.y)
  context.scale(view.scale, view.scale)
  context.fillStyle = "#ceddbd"
  context.fill(paths.parks)
  context.fillStyle = "#d6cfc2"
  context.fill(paths.buildings)
  context.strokeStyle = "#c6bdad"
  context.lineWidth = 0.65
  context.stroke(paths.buildings)
  context.lineCap = "round"
  context.lineJoin = "round"

  const roadStyles = [
    { size: 8, casing: "#d1c9bc", fill: "#fffdfa" },
    { size: 12, casing: "#cfc2ac", fill: "#fff8e8" },
    { size: 15, casing: "#d7be93", fill: "#f9e6bd" },
  ]
  for (const [index, { size, casing }] of roadStyles.entries()) {
    context.lineWidth = size + 2
    context.strokeStyle = casing
    context.stroke(paths.roads[index])
  }
  for (const [index, { size, fill }] of roadStyles.entries()) {
    context.lineWidth = size
    context.strokeStyle = fill
    context.stroke(paths.roads[index])
  }
  context.restore()

  context.textBaseline = "middle"
  context.textAlign = "center"
  context.lineJoin = "round"
  context.lineWidth = 3
  context.strokeStyle = "#fffdf7"
  context.fillStyle = "#5d5346"
  context.font = "600 11px system-ui"
  const labels = new Map<string, MapPoint[]>()
  for (const rank of [2, 1, 0]) {
    for (const road of data.roads) {
      if (road.rank === rank) labelStreet(road, view, context, labels)
    }
  }
}
