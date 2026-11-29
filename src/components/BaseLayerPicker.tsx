import { useEffect, useRef, useState } from 'react'
import { TILE_SOURCES } from '../map/tileLayers'
import { useUIStore } from '../store/uiStore'

/** 常驻图层按钮：点开列出全部底图，工具栏收起时也能切换 */
export function BaseLayerPicker() {
  const baseLayerKey = useUIStore((s) => s.baseLayerKey)
  const setBaseLayer = useUIStore((s) => s.setBaseLayer)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const current = TILE_SOURCES.find((s) => s.key === baseLayerKey) ?? TILE_SOURCES[0]

  return (
    <div className="layer-switcher" ref={rootRef}>
      <button
        className="layer-switcher-btn"
        onClick={() => setOpen((v) => !v)}
        title="切换地图底图"
        aria-expanded={open}
      >
        <span className="layer-switcher-icon">{current.emoji}</span>
        <span className="layer-switcher-text">图层</span>
      </button>
      {open && (
        <div className="layer-menu" role="menu" aria-label="选择地图底图">
          <div className="layer-menu-title">选一张地图底图</div>
          {TILE_SOURCES.map((s) => {
            const active = s.key === baseLayerKey
            return (
              <button
                key={s.key}
                className={`layer-option ${active ? 'layer-option-active' : ''}`}
                onClick={() => {
                  setBaseLayer(s.key)
                  setOpen(false)
                }}
                role="menuitemradio"
                aria-checked={active}
              >
                <span className="layer-option-emoji">{s.emoji}</span>
                <span className="layer-option-name">{s.name}</span>
                {active && <span className="layer-option-check">✓</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
