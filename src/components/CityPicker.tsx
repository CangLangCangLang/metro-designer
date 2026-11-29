import { useMemo, useState } from 'react'
import { pinyin } from 'pinyin-pro'
import { CITIES, cityByKey, type CityPreset } from '../data/cities'
import { mapRef } from '../map/mapRef'
import { useWorkStore } from '../store/workStore'

/** 预计算每个城市的拼音（首字母 + 全拼），支持 'lz' / 'lanzhou' 搜索 */
interface CityWithPinyin {
  city: CityPreset
  initials: string
  full: string
}

/** 最多渲染的候选城市数（其余提示「继续输入缩小范围」），避免一次渲染几百个按钮卡顿 */
const MAX_RENDER = 80

const CITY_INDEX: CityWithPinyin[] = CITIES.map((city) => ({
  city,
  initials: pinyin(city.name, { pattern: 'first', toneType: 'none', type: 'array' })
    .join('')
    .toLowerCase(),
  full: pinyin(city.name.replace(/[·\s]/g, ''), { toneType: 'none', type: 'array' })
    .join('')
    .toLowerCase(),
}))

function matchCity(item: CityWithPinyin, q: string): boolean {
  const query = q.trim().toLowerCase()
  if (!query) return true
  return (
    item.city.name.includes(query) ||
    item.initials.includes(query) ||
    item.full.includes(query)
  )
}

/** 在线搜索任意地名（Nominatim，无需 key），返回坐标 */
async function searchOnline(q: string): Promise<{ lat: number; lng: number } | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=zh-CN&countrycodes=cn&q=${encodeURIComponent(q)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const data: { lat: string; lon: string }[] = await res.json()
  if (data.length === 0) return null
  return { lat: Number(data[0].lat), lng: Number(data[0].lon) }
}

/** 城市搜索对话框：内置约 150 城（含无地铁城市）+ 在线搜索兜底 */
export function CityPicker() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const filtered = useMemo(() => CITY_INDEX.filter((c) => matchCity(c, query)), [query])

  const flyTo = (center: [number, number], zoom: number) => {
    mapRef.current?.flyTo(center, zoom, { duration: 1.2 })
    setOpen(false)
    setQuery('')
    setError('')
    setNotice('')
  }

  /** 内置城市：还没放站就同步改作品城市；已有站只移动地图，不动作品城市 */
  const chooseCity = (city: CityPreset) => {
    const { work, mutate } = useWorkStore.getState()
    if (!work || Object.keys(work.stations).length === 0) {
      if (work) {
        const oldCityName = cityByKey(work.cityKey)?.name
        const isDefaultName =
          !!oldCityName &&
          [ `我的${oldCityName}地铁`, `我的${oldCityName}地铁图`, `我的${oldCityName}线路图` ].includes(work.name)
        mutate(
          (w) => ({
            ...w,
            cityKey: city.key,
            view: { lat: city.center[0], lng: city.center[1], zoom: city.zoom },
            name: isDefaultName ? `我的${city.name}线路图` : w.name,
          }),
          false,
        )
      }
      flyTo(city.center, city.zoom)
      return
    }
    // 已有作品内容：只把地图飞过去，城市/文件名保持不变
    mapRef.current?.flyTo(city.center, city.zoom, { duration: 1.2 })
    setNotice('作品里已经有车站啦，这次只把地图移过去，作品城市不变～')
    window.setTimeout(() => {
      setOpen(false)
      setNotice('')
    }, 2200)
  }

  const handleOnlineSearch = async () => {
    const q = query.trim()
    if (!q || searching) return
    setSearching(true)
    setError('')
    try {
      const hit = await searchOnline(q)
      if (hit) {
        flyTo([hit.lat, hit.lng], 12)
      } else {
        setError(`没有找到「${q}」，换个写法试试？比如加上“市”或“省”`)
      }
    } catch {
      setError('网络不太好～也可以直接拖动地图，想去哪就去哪！')
    } finally {
      setSearching(false)
    }
  }

  return (
    <>
      <button className="ui-select city-picker-btn" onClick={() => setOpen(true)} title="选择或搜索城市">
        🏙️ 找城市
      </button>

      {open && (
        <div className="dialog-mask" onClick={() => setOpen(false)}>
          <div className="dialog dialog-city" onClick={(e) => e.stopPropagation()}>
            <div className="dialog-title">🏙️ 想去哪个城市画线路？</div>
            <input
              className="dialog-input"
              autoFocus
              placeholder="输入城市名或拼音首字母，如：兰州 / lz / lanzhou"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setError('')
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (filtered.length > 0) {
                    chooseCity(filtered[0].city)
                  } else {
                    void handleOnlineSearch()
                  }
                }
              }}
            />

            {error && <div className="city-search-error">😢 {error}</div>}
            {notice && <div className="city-notice">ℹ️ {notice}</div>}

            <div className="city-grid">
              {filtered.slice(0, MAX_RENDER).map(({ city }) => (
                <button
                  key={city.key}
                  className="city-item"
                  onClick={() => chooseCity(city)}
                >
                  {city.name}
                </button>
              ))}
            </div>
            {filtered.length > MAX_RENDER && (
              <div className="city-more-hint">
                还有 {filtered.length - MAX_RENDER} 个结果，继续输入拼音首字母缩小范围～
              </div>
            )}

            {query.trim() && (
              <button
                className="btn btn-primary btn-block"
                disabled={searching}
                onClick={() => void handleOnlineSearch()}
              >
                {searching ? '🔍 正在搜索…' : `🌍 上网搜「${query.trim()}」`}
              </button>
            )}

            <button className="btn btn-block" onClick={() => setOpen(false)}>
              取消
            </button>
          </div>
        </div>
      )}
    </>
  )
}
