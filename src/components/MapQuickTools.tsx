import { mapRef } from '../map/mapRef'
import { useUIStore } from '../store/uiStore'
import { useWorkStore } from '../store/workStore'

/** 地图右侧常驻入口：贴纸 + 灵感，工具栏收起时孩子也找得到 */
export function MapQuickTools() {
  const stickerPanelOpen = useUIStore((s) => s.stickerPanelOpen)
  const mode = useUIStore((s) => s.mode)
  const waypointMode = mode === 'waypoint'
  const setStickerPanelOpen = useUIStore((s) => s.setStickerPanelOpen)
  const setPlacingSticker = useUIStore((s) => s.setPlacingSticker)
  const setActiveLine = useUIStore((s) => s.setActiveLine)
  const setMode = useUIStore((s) => s.setMode)
  const setLinePanelCollapsed = useUIStore((s) => s.setLinePanelCollapsed)

  /** 在当前视野里生成一条带好玩站名的示范线路，孩子接着改就行 */
  const createInspiration = () => {
    const bounds = mapRef.current?.getBounds()
    const center = bounds?.getCenter()
    const view = useWorkStore.getState().work?.view
    const centerPt = center
      ? { lat: center.lat, lng: center.lng }
      : { lat: view?.lat ?? 39.9042, lng: view?.lng ?? 116.4074 }
    const span = bounds
      ? {
          lat: Math.max(0.004, (bounds.getNorth() - bounds.getSouth()) * 0.28),
          lng: Math.max(0.004, (bounds.getEast() - bounds.getWest()) * 0.28),
        }
      : { lat: 0.008, lng: 0.008 }
    const id = useWorkStore.getState().createInspirationLine(centerPt, span)
    if (!id) return
    setPlacingSticker(null)
    setActiveLine(id)
    setMode('draw')
    setLinePanelCollapsed(false)
  }

  return (
    <div className="quick-tools">
      <button
        className={`layer-switcher-btn quick-tool-btn ${stickerPanelOpen ? 'quick-tool-on' : ''}`}
        onClick={() => setStickerPanelOpen(!stickerPanelOpen)}
        title={stickerPanelOpen ? '收起贴纸面板' : '给地图贴点好玩的'}
      >
        <span className="layer-switcher-icon">🎨</span>
        <span className="layer-switcher-text">贴纸</span>
      </button>
      <button
        className={`layer-switcher-btn quick-tool-btn ${waypointMode ? 'quick-tool-on' : ''}`}
        onClick={() => {
          setPlacingSticker(null)
          setMode(waypointMode ? 'draw' : 'waypoint')
        }}
        title={waypointMode ? '回到放站模式' : '放转折点：线在这里拐弯，但不算站点'}
      >
        <span className="layer-switcher-icon">⤴️</span>
        <span className="layer-switcher-text">{waypointMode ? '放站' : '转折'}</span>
      </button>
      <button
        className="layer-switcher-btn quick-tool-btn"
        onClick={createInspiration}
        title="不知道画什么？一键生成一条示范线路，可以随便改"
      >
        <span className="layer-switcher-icon">🎲</span>
        <span className="layer-switcher-text">灵感</span>
      </button>
    </div>
  )
}
