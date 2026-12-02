import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import { useWorkStore } from '../store/workStore'
import { useUIStore } from '../store/uiStore'
import { buildRouteGeom, pointAtDistance, type RouteGeom } from './routeGeom'
import { metersPerPixel, segmentLengthsMeters } from '../utils/geo'
import { vehicleOf } from '../model/vehicles'
import { playSound } from '../utils/sound'
import { speakStation } from '../utils/announce'

/** 时速→屏幕速度换算系数：80km/h 在 1x 播放倍率下约 170px/s（任何缩放级别速度感一致） */
const PX_PER_KMH = 2.1

interface TrainRuntime {
  marker: L.Marker
  geom: RouteGeom
  dist: number
  dir: 1 | -1
  lineId: string
  /** 各站沿线路的累计距离（与 stationNames 对齐，已按实际几何缩放） */
  stationDist: number[]
  stationNames: string[]
}

/** 站点在折线上的位置：用区间里程推算，再按实际几何总长缩放，保证和列车位置对齐 */
function stationTrack(lineId: string, geom: RouteGeom) {
  const work = useWorkStore.getState().work
  const line = work?.lines.find((l) => l.id === lineId)
  if (!work || !line) return { stationDist: [] as number[], stationNames: [] as string[] }
  const sts = line.stationIds.map((id) => work.stations[id]).filter(Boolean)
  const lens = segmentLengthsMeters(line, work.stations)
  let acc = 0
  const raw = [0]
  for (const len of lens) {
    acc += len
    raw.push(acc)
  }
  const scale = geom.total / (acc || 1)
  return {
    stationDist: raw.map((d) => d * scale),
    stationNames: sts.map((s) => s!.name),
  }
}

function trainIcon(color: string, emoji: string) {
  return L.divIcon({
    className: 'train-marker',
    html: `<div class="train-token" style="--c:${color}"><div class="train-bob"><div class="train-arrow"></div><span class="train-emoji">${emoji}</span></div></div>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  })
}

/** 列车动画层：单 rAF 循环驱动所有列车，按屏幕像素匀速（缩放自适应） */
export function TrainLayer() {
  const map = useMap()
  const work = useWorkStore((s) => s.work)
  const trainsRef = useRef(new Map<string, TrainRuntime>())

  // 同步列车与线路配置
  useEffect(() => {
    const trains = trainsRef.current
    const activeLines = (work?.lines ?? []).filter(
      (l) => l.train.enabled && l.visible && l.stationIds.length >= 2,
    )
    const activeIds = new Set(activeLines.map((l) => l.id))

    // 移除失效列车
    for (const [id, t] of trains) {
      if (!activeIds.has(id)) {
        t.marker.remove()
        trains.delete(id)
      }
    }

    // 新增 / 更新
    for (const line of activeLines) {
      const geom = buildRouteGeom(line, work!.stations)
      if (geom.total < 1) continue
      const emoji = vehicleOf(line).emoji
      const existing = trains.get(line.id)
      const track = stationTrack(line.id, geom)
      if (existing) {
        existing.geom = geom
        existing.dist = Math.min(existing.dist, geom.total)
        existing.stationDist = track.stationDist
        existing.stationNames = track.stationNames
        existing.marker.setIcon(trainIcon(line.color, emoji))
      } else {
        const marker = L.marker([geom.pts[0].lat, geom.pts[0].lng], {
          icon: trainIcon(line.color, emoji),
          interactive: true,
          keyboard: false,
          zIndexOffset: 1000,
        }).addTo(map)
        marker.on('click', () => {
          const current = useWorkStore.getState().work?.lines.find((l) => l.id === line.id)
          playSound('honk')
          window.dispatchEvent(
            new CustomEvent('md:honk', {
              detail: { emoji: current ? vehicleOf(current).emoji : emoji },
            }),
          )
        })
        trains.set(line.id, {
          marker,
          geom,
          dist: 0,
          dir: 1,
          lineId: line.id,
          ...track,
        })
      }
    }
  }, [work, map])

  // 单 rAF 动画循环
  useEffect(() => {
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const playing = useUIStore.getState().trainPlaying
      if (playing) {
        const currentWork = useWorkStore.getState().work
        const scale = useUIStore.getState().trainSpeedScale
        const mpp = metersPerPixel(map.getCenter().lat, map.getZoom())
        for (const t of trainsRef.current.values()) {
          const line = currentWork?.lines.find((l) => l.id === t.lineId)
          if (!line) continue
          const { latlng, bearing, segIdx } = pointAtDistance(t.geom, t.dist)
          // 当前区间时速（可被 segmentSpeeds 覆盖）× 换算系数 × 播放倍率
          const kmh = line.segmentSpeeds?.[segIdx] ?? line.speedKmh ?? 80
          const speed = kmh * PX_PER_KMH * scale * mpp
          const before = t.dist
          let wrapped = false
          t.dist += t.dir * speed * dt
          if (line.train.mode === 'loop') {
            if (t.dist > t.geom.total) {
              t.dist -= t.geom.total
              wrapped = true
            }
            if (t.dist < 0) {
              t.dist += t.geom.total
              wrapped = true
            }
          } else {
            if (t.dist >= t.geom.total) {
              t.dist = t.geom.total
              t.dir = -1
            } else if (t.dist <= 0) {
              t.dist = 0
              t.dir = 1
            }
          }

          // 经过中间站时报下一站（首尾站不报，循环掉头那一帧也不报）
          if (!wrapped && t.stationDist.length >= 2) {
            for (let i = 1; i < t.stationDist.length - 1; i++) {
              const d = t.stationDist[i]
              if (d <= 0 || d >= t.geom.total) continue
              const crossed =
                t.dir === 1 ? before < d && t.dist >= d : before > d && t.dist <= d
              if (!crossed) continue
              const nextIdx = t.dir === 1 ? i + 1 : i - 1
              const name = t.stationNames[nextIdx]
              if (name) speakStation(name)
              break
            }
          }
          t.marker.setLatLng(latlng)
          // 容器随行进方向旋转；emoji 反向旋转保持正向
          const root = t.marker.getElement()
          const token = root?.querySelector<HTMLElement>('.train-token')
          const emoji = root?.querySelector<HTMLElement>('.train-emoji')
          if (token) token.style.transform = `rotate(${bearing}deg)`
          if (emoji) emoji.style.transform = `rotate(${-bearing}deg)`
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [map])

  return null
}
