import type { FreehandStroke, Line, Station, Sticker, VehicleType, Work } from './types'
import { newId } from '../utils/id'
import { DEFAULT_DWELL_SEC, DEFAULT_FIRST_TRAIN, DEFAULT_LAST_TRAIN } from '../utils/geo'
import { defaultLineName, VEHICLES } from './vehicles'

/** 儿童友好线路调色板（参照真实地铁常用色 + 高区分度补充色，共 24 种） */
export const LINE_COLORS = [
  '#E60012', // 红
  '#005BAC', // 蓝
  '#009A44', // 绿
  '#F29600', // 橙
  '#8E24AA', // 紫
  '#00ACC1', // 青
  '#C2185B', // 品红
  '#FDD835', // 黄
  '#6D4C41', // 棕
  '#3949AB', // 靛蓝
  '#7CB342', // 浅绿
  '#757575', // 灰
  '#E91E63', // 玫红
  '#1DE9B6', // 薄荷
  '#FF6F00', // 深橙
  '#3D5AFE', // 宝蓝
  '#00BFA5', // 蓝绿
  '#D81B60', // 胭脂
  '#AEEA00', // 柠檬
  '#5D4037', // 咖啡
  '#00838F', // 青蓝
  '#8D6E63', // 驼色
  '#C0CA33', // 橄榄
  '#90A4AE', // 蓝灰
]

/** 生成下一个线路默认名：1号线 / 1路公交 / G1次（跳过已占用的数字） */
export function nextLineName(lines: Line[], vehicle: VehicleType = 'metro'): string {
  const used = new Set<number>()
  for (const l of lines) {
    const m = l.name.match(/^(\d+)(?:号线|路公交)$/) ?? l.name.match(/^G(\d+)次$/)
    if (m) used.add(parseInt(m[1], 10))
  }
  let n = 1
  while (used.has(n)) n++
  return defaultLineName(vehicle, n)
}

/** 生成下一个线路默认色：取调色板中使用次数最少的颜色 */
export function nextLineColor(lines: Line[]): string {
  const count = new Map<string, number>()
  for (const l of lines) count.set(l.color, (count.get(l.color) ?? 0) + 1)
  let best = LINE_COLORS[0]
  let bestCount = Infinity
  for (const c of LINE_COLORS) {
    const n = count.get(c) ?? 0
    if (n < bestCount) {
      best = c
      bestCount = n
    }
  }
  return best
}

export function createLine(name: string, color: string, vehicle: VehicleType = 'metro'): Line {
  const meta = VEHICLES[vehicle]
  return {
    id: newId(),
    name,
    color,
    stationIds: [],
    visible: true,
    vehicle,
    train: { enabled: false, speed: 2, mode: 'pingpong' },
    style: meta.style,
    pathMode: meta.pathMode,
    speedKmh: meta.speedKmh,
    defaultGround: 'ground',
    dwellSeconds: meta.dwellSeconds,
    firstTrain: DEFAULT_FIRST_TRAIN,
    lastTrain: DEFAULT_LAST_TRAIN,
  }
}

/** 站点默认图标池（儿童友好的常见地标 emoji）。新车站默认随机取一个，让地图更生动，
 *  不再是清一色圆点；用户仍可在选中栏把单个站改回"默认圆点"。 */
export const STATION_ICON_POOL = [
  '🏥', '🏫', '🏟️', '🚉', '🏰', '⛪',
  '🏦', '🏪', '🌳', '🏖️', '🗼', '🎡',
  '🏠', '🏢', '🚇', '✈️', '🚌', '🚏',
  '🏛️', '🎠', '🏬', '⛲', '🍔', '☕',
  '🛒', '⛽', '🏯', '🗽',
]

/** 孩子会喜欢的站名池：点骰子随机换一个，不满意再自己改 */
export const FUN_STATION_NAMES = [
  '恐龙园', '冰淇淋站', '火箭场', '糖果屋', '大城堡', '星星广场',
  '小熊公园', '彩虹桥', '海盗船', '机器人城', '云朵站', '游乐场',
  '海底世界', '魔法学院', '足球场', '动物园', '披萨店', '图书馆',
]

export function randomStationName(current?: string): string {
  const pool = FUN_STATION_NAMES.filter((n) => n !== current)
  return pool[Math.floor(Math.random() * pool.length)]
}

/** 线路名骰子用的一批好玩名字 */
export const FUN_LINE_NAMES = [
  '恐龙快线', '彩虹专线', '冰淇淋号', '火箭直达', '糖果专列', '星星线',
  '海盗快车', '云朵号', '魔法专线', '小熊快线', '游乐场专列', '嘟嘟线',
]

export function randomLineName(current?: string): string {
  const pool = FUN_LINE_NAMES.filter((n) => n !== current)
  return pool[Math.floor(Math.random() * pool.length)]
}

export function createStation(name: string, lat: number, lng: number): Station {
  const icon = STATION_ICON_POOL[Math.floor(Math.random() * STATION_ICON_POOL.length)]
  return { id: newId(), name, lat, lng, icon }
}

export function createSticker(emoji: string, lat: number, lng: number): Sticker {
  return { id: newId(), emoji, lat, lng, scale: 1 }
}

export function createFreehand(
  color: string,
  points: { lat: number; lng: number }[],
  width: 1 | 2 | 3 = 2,
  startStationId: string | null = null,
  endStationId: string | null = null,
): FreehandStroke {
  return { id: newId(), color, points, width, startStationId, endStationId }
}

export function createWork(
  name: string,
  cityKey: string | undefined,
  center: { lat: number; lng: number },
  zoom: number,
): Work {
  const now = Date.now()
  return {
    id: newId(),
    name,
    cityKey,
    view: { lat: center.lat, lng: center.lng, zoom },
    stations: {},
    lines: [],
    stickers: [],
    freehands: [],
    createdAt: now,
    updatedAt: now,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  }
}

/** 旧版本作品数据补默认值（加载/导入时调用，原地修改并返回）。
 *  通过 schemaVersion 做前向迁移，保证老作品在新版本里不丢不乱。 */
export const CURRENT_SCHEMA_VERSION = 4

export function normalizeWork(work: Work): Work {
  const from = work.schemaVersion ?? 1
  for (const line of work.lines) {
    line.vehicle ??= 'metro'
    line.style ??= VEHICLES[line.vehicle].style
    line.pathMode ??= VEHICLES[line.vehicle].pathMode
    line.speedKmh ??= VEHICLES[line.vehicle].speedKmh
    line.defaultGround ??= 'ground'
    // v3：运营时刻（停站时长 / 首末班车）。仅补默认值，不覆盖用户已设置的值
    line.dwellSeconds ??= DEFAULT_DWELL_SEC
    line.firstTrain ??= DEFAULT_FIRST_TRAIN
    line.lastTrain ??= DEFAULT_LAST_TRAIN
  }
  // 站点级新字段（v2：icon / exits）
  for (const st of Object.values(work.stations)) {
    if (from < 2) {
      if (st.exits === undefined) st.exits = []
    }
    // 清理非法出口数据
    if (st.exits && !Array.isArray(st.exits)) st.exits = []
  }
  work.freehands ??= []
  work.schemaVersion = CURRENT_SCHEMA_VERSION
  return work
}
