import type { Line, Station } from '../model/types'
import { smoothSampleWithSeg } from './smooth'

export type Ground = 'ground' | 'under'

export interface SegPart {
  /** 站点区间序号（stationIds[i]→stationIds[i+1] 的 i） */
  segIdx: number
  /** 该段折线点（lat,lng），首末点与相邻段共享，保证视觉连续 */
  pts: [number, number][]
  ground: Ground
}

/**
 * 把一条线路切成「站间区间」列表，每段带地上/地下标记。
 * - 直线模式：每段就是相邻两站的直连。
 * - 曲线模式：用 Catmull-Rom 平滑采样，按 segOf 把密点分组；相邻段共享边界点避免断缝。
 * 地上/地下取决于该区间在 segmentGround 的覆盖，否则跟随线路 defaultGround（默认 ground）。
 */
export function lineSegments(line: Line, stations: Record<string, Station>): SegPart[] {
  const raw = line.stationIds
    .map((id) => stations[id])
    .filter((s): s is Station => Boolean(s))
  const wps = line.waypoints
  // 只有一个站但有末端折点时也要渲染（线从站拐出去）
  if (raw.length < 2 && !(wps?.[Math.max(0, raw.length - 1)]?.length ?? 0)) return []

  const defaultG: Ground = line.defaultGround ?? 'ground'
  const groundAt = (i: number): Ground => line.segmentGround?.[i] ?? defaultG

  // 纯折点线路（还没放站）：直接按放置顺序连成一段折线
  if (raw.length === 0) {
    const all = Object.values(wps ?? {}).flat()
    if (all.length < 2) return []
    return [
      {
        segIdx: 0,
        pts: all.map((p) => [p.lat, p.lng] as [number, number]),
        ground: groundAt(0),
      },
    ]
  }

  const hasWaypoints = !!wps && Object.values(wps).some((arr) => arr.length > 0)

  // 有转折点时必须走折线分支：平滑曲线会绕过折点，不能保留拐角
  if ((line.pathMode ?? 'straight') === 'smooth' && raw.length >= 3 && !hasWaypoints) {
    const { points, segOf } = smoothSampleWithSeg(raw.map((s) => ({ x: s.lat, y: s.lng })))
    const parts: SegPart[] = []
    let cur: [number, number][] = [[points[0].x, points[0].y]]
    let curSeg = segOf[0]
    for (let i = 1; i < points.length; i++) {
      const p: [number, number] = [points[i].x, points[i].y]
      if (segOf[i] !== curSeg) {
        // 当前段收尾（带上边界点），下一段从同一边界点起笔，保证连续
        cur.push(p)
        parts.push({ segIdx: curSeg, pts: cur, ground: groundAt(curSeg) })
        cur = [p]
        curSeg = segOf[i]
      } else {
        cur.push(p)
      }
    }
    if (cur.length >= 2) parts.push({ segIdx: curSeg, pts: cur, ground: groundAt(curSeg) })
    return parts
  }

  const parts: SegPart[] = []
  for (let i = 0; i < raw.length - 1; i++) {
    const mid = (wps?.[i] ?? []).map((p) => [p.lat, p.lng] as [number, number])
    parts.push({
      segIdx: i,
      pts: [
        [raw[i].lat, raw[i].lng],
        ...mid,
        [raw[i + 1].lat, raw[i + 1].lng],
      ],
      ground: groundAt(i),
    })
  }

  // 末端折点：最后一个站之后的延伸，归到最后一个区间（共用它的时速/地上地下）
  const tail = wps?.[raw.length - 1] ?? []
  if (tail.length > 0 && raw.length >= 1) {
    const last = raw[raw.length - 1]
    parts.push({
      segIdx: Math.max(0, raw.length - 2),
      pts: [[last.lat, last.lng], ...tail.map((p) => [p.lat, p.lng] as [number, number])],
      ground: groundAt(Math.max(0, raw.length - 2)),
    })
  }

  // 手绘覆盖：若某区间被画笔重绘（segmentPaths），用笔画路径替换该区间的 pts，
  // 并把首尾点对齐到区间两端站点，保证与相邻段无缝衔接。这样画笔形状真正成为线路，
  // 不再额外渲染一条独立画笔线。
  const customPaths = line.segmentPaths
  if (customPaths) {
    const out: SegPart[] = []
    for (const part of parts) {
      const cp = customPaths[part.segIdx]
      const a = raw[part.segIdx]
      const b = raw[part.segIdx + 1]
      if (cp && cp.length >= 2 && a && b) {
        const pts: [number, number][] = cp.map((p) => [p.lat, p.lng])
        pts[0] = [a.lat, a.lng]
        pts[pts.length - 1] = [b.lat, b.lng]
        out.push({ ...part, pts })
        continue
      }
      out.push(part)
    }
    return out
  }
  return parts
}
