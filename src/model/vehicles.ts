import type { Line, LineStyle, PathMode, VehicleType } from './types'
import { DEFAULT_DWELL_SEC } from '../utils/geo'

export interface VehicleMeta {
  key: VehicleType
  label: string
  emoji: string
  speedKmh: number
  dwellSeconds: number
  style: LineStyle
  pathMode: PathMode
  /** 导出与地图上线芯宽度 */
  coreWeight: number
}

export const VEHICLE_LIST: VehicleMeta[] = [
  {
    key: 'metro',
    label: '地铁',
    emoji: '🚇',
    speedKmh: 80,
    dwellSeconds: DEFAULT_DWELL_SEC,
    style: 'solid',
    pathMode: 'straight',
    coreWeight: 5,
  },
  {
    key: 'bus',
    label: '公交',
    emoji: '🚌',
    speedKmh: 40,
    dwellSeconds: 20,
    style: 'dashed',
    pathMode: 'smooth',
    coreWeight: 4,
  },
  {
    key: 'rail',
    label: '高铁',
    emoji: '🚄',
    speedKmh: 300,
    dwellSeconds: 10,
    style: 'solid',
    pathMode: 'smooth',
    coreWeight: 6,
  },
]

export const VEHICLES: Record<VehicleType, VehicleMeta> = {
  metro: VEHICLE_LIST[0],
  bus: VEHICLE_LIST[1],
  rail: VEHICLE_LIST[2],
}

export function vehicleOf(line: Line): VehicleMeta {
  return VEHICLES[line.vehicle ?? 'metro']
}

/** 按交通工具生成孩子一看就懂的线路名 */
export function defaultLineName(vehicle: VehicleType, n: number): string {
  if (vehicle === 'bus') return `${n}路公交`
  if (vehicle === 'rail') return `G${n}次`
  return `${n}号线`
}

/** 判断线路名是否还是自动生成的默认名（改过名就不覆盖） */
export function isDefaultLineName(name: string): boolean {
  return /^(?:\d+号线|\d+路公交|G\d+次)$/.test(name)
}

/** 从默认名里取出编号，用于切换类型时保留原来的序号 */
export function defaultLineNumber(name: string): number | null {
  const m = name.match(/^(\d+)(?:号线|路公交)$/) ?? name.match(/^G(\d+)次$/)
  return m ? parseInt(m[1], 10) : null
}
