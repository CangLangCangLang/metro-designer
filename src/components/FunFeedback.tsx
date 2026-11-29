import { useEffect, useState } from 'react'
import type L from 'leaflet'
import { mapRef } from '../map/mapRef'
import { useUIStore } from '../store/uiStore'
import { useWorkStore } from '../store/workStore'
import { playSound } from '../utils/sound'
import { vehicleOf } from '../model/vehicles'

interface Burst {
  id: number
  x: number
  y: number
}

interface Toast {
  id: number
  text: string
  emoji: string
}

let seq = 0

/** 画站小星星、线路开通庆祝、点车鸣笛，以及音效开关 */
export function FunFeedback() {
  const muted = useUIStore((s) => s.muted)
  const setMuted = useUIStore((s) => s.setMuted)
  const [bursts, setBursts] = useState<Burst[]>([])
  const [toast, setToast] = useState<Toast | null>(null)

  const showToast = (text: string, emoji: string) => {
    const id = ++seq
    setToast({ id, text, emoji })
    window.setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur))
    }, 2600)
  }

  useEffect(() => {
    const onStationAdded = (e: Event) => {
      const latlng = (e as CustomEvent<{ latlng: L.LatLng }>).detail?.latlng
      playSound('pop')
      if (!latlng || !mapRef.current) return
      const p = mapRef.current.latLngToContainerPoint(latlng)
      const id = ++seq
      setBursts((cur) => [...cur, { id, x: p.x, y: p.y }])
      window.setTimeout(() => {
        setBursts((cur) => cur.filter((b) => b.id !== id))
      }, 900)
    }
    const onHonk = (e: Event) => {
      const emoji = (e as CustomEvent<{ emoji: string }>).detail?.emoji ?? '🚇'
      showToast('嘀嘀～ 小火车认识你啦！', emoji)
    }
    window.addEventListener('md:station-added', onStationAdded)
    window.addEventListener('md:honk', onHonk)
    return () => {
      window.removeEventListener('md:station-added', onStationAdded)
      window.removeEventListener('md:honk', onHonk)
    }
  }, [])

  // 某条线路从不足 3 站变成 3 站时，庆祝一次
  useEffect(() => {
    let prevWorkId: string | undefined
    let prevCounts = new Map<string, number>()

    const countsOf = (work: ReturnType<typeof useWorkStore.getState>['work']) => {
      const m = new Map<string, number>()
      if (work) for (const l of work.lines) m.set(l.id, l.stationIds.length)
      return m
    }

    const unsub = useWorkStore.subscribe((state) => {
      const work = state.work
      const next = countsOf(work)
      if (work?.id !== prevWorkId) {
        prevWorkId = work?.id
        prevCounts = next
        return
      }
      for (const [id, count] of next) {
        if ((prevCounts.get(id) ?? 0) < 3 && count >= 3) {
          const line = work?.lines.find((l) => l.id === id)
          if (!line) continue
          const meta = vehicleOf(line)
          playSound('open')
          showToast(`${line.name}开通啦！`, meta.emoji)
        }
      }
      prevCounts = next
    })

    return unsub
  }, [])

  return (
    <>
      <button
        className="fun-sound-toggle"
        onClick={() => setMuted(!muted)}
        title={muted ? '打开趣味音效' : '关掉趣味音效'}
      >
        {muted ? '🔇' : '🔊'}
      </button>
      {bursts.map((b) => (
        <div key={b.id} className="fun-burst" style={{ left: b.x, top: b.y }}>
          {['✨', '⭐', '💫'].map((s, i) => (
            <span key={s} style={{ animationDelay: `${i * 70}ms` }}>
              {s}
            </span>
          ))}
        </div>
      ))}
      {toast && (
        <div className="fun-toast" key={toast.id}>
          <span className="fun-toast-emoji">{toast.emoji}</span>
          {toast.text}
        </div>
      )}
    </>
  )
}
