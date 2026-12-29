import type { Point } from "./operations"

type MapCoordinate = [x: number, y: number]
export type MapPoint = { x: number; y: number }
export type MissionRoad = {
  id: number
  name: string
  rank: number
  points: MapCoordinate[]
}
export type MissionMapData = {
  roads: MissionRoad[]
  buildings: MapCoordinate[][]
  parks: { name: string; points: MapCoordinate[] }[]
}

const center = { lat: 37.7613, lng: -122.4211 }
const metersPerDegree = { lat: 111195, lng: 87900 }

export function projectMissionPoint({ lat, lng }: Point): MapPoint {
  return {
    x: (lng - center.lng) * metersPerDegree.lng,
    y: (center.lat - lat) * metersPerDegree.lat,
  }
}

export function unprojectMissionPoint({ x, y }: MapPoint): Point {
  return {
    lat: center.lat - y / metersPerDegree.lat,
    lng: center.lng + x / metersPerDegree.lng,
  }
}
