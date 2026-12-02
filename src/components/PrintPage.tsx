import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import type { Station, Work } from '../model/types'
import { loadWork } from '../store/persist'
import { exportWorkToSVG } from '../export/renderSVG'
import { vehicleOf } from '../model/vehicles'
import {
  DEFAULT_FIRST_TRAIN,
  formatDuration,
  formatHHMM,
  parseHHMM,
  stationOffsetsMinutes,
  tripMinutesWithDwell,
} from '../utils/geo'

const PASSENGER_KEY = 'md:ticketPassenger'

/** 打印页：整页 SVG + A4 排版，第二页附一张可填名字的车票 */
export function PrintPage() {
  const { workId } = useParams<{ workId: string }>()
  const navigate = useNavigate()
  const [work, setWork] = useState<Work | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [passenger, setPassenger] = useState(() => localStorage.getItem(PASSENGER_KEY) ?? '')
  const [ticketLineId, setTicketLineId] = useState('')

  useEffect(() => {
    loadWork(workId ?? '').then((w) => {
      if (w) setWork(w)
      else setNotFound(true)
    })
  }, [workId])

  const ticketLines = useMemo(
    () => work?.lines.filter((l) => l.stationIds.length >= 2) ?? [],
    [work],
  )
  useEffect(() => {
    if (!ticketLines.length) return
    if (!ticketLines.some((l) => l.id === ticketLineId)) setTicketLineId(ticketLines[0].id)
  }, [ticketLines, ticketLineId])

  const ticketLine = ticketLines.find((l) => l.id === ticketLineId) ?? ticketLines[0] ?? null
  const ticket = useMemo(() => {
    if (!work || !ticketLine) return null
    const sts = ticketLine.stationIds
      .map((id) => work.stations[id])
      .filter((s): s is Station => Boolean(s))
    if (sts.length < 2) return null
    const offsets = stationOffsetsMinutes(ticketLine, work.stations)
    const start = parseHHMM(ticketLine.firstTrain) ?? parseHHMM(DEFAULT_FIRST_TRAIN) ?? 360
    // 座位号由作品和线路决定：同一张票每次打印都一样
    const seed = `${work.id}:${ticketLine.id}`
    let h = 0
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0
    const n = Math.abs(h)
    return {
      from: sts[0].name,
      to: sts[sts.length - 1].name,
      depart: formatHHMM(start),
      arrive: formatHHMM(start + (offsets[offsets.length - 1] ?? 0)),
      duration: formatDuration(tripMinutesWithDwell(ticketLine, work.stations)),
      name: ticketLine.name,
      emoji: vehicleOf(ticketLine).emoji,
      seat: `${(n % 8) + 1}车${((n >> 3) % 40) + 1}号`,
      date: new Date().toLocaleDateString('zh-CN'),
    }
  }, [work, ticketLine])

  if (notFound) {
    return (
      <div className="page-loading">
        <div>😢 找不到这个作品</div>
        <button className="btn btn-primary" onClick={() => navigate('/')}>
          🏠 回到画廊
        </button>
      </div>
    )
  }

  if (!work) {
    return (
      <div className="page-loading">
        <div className="page-loading-emoji">🖨️</div>
        <div>正在准备打印…</div>
      </div>
    )
  }

  const { svg } = exportWorkToSVG(work, {
    background: 'white',
    showLegend: true,
    showStickers: true,
    showTitle: true,
  })

  return (
    <div className="print-page">
      <div className="print-toolbar no-print">
        <button className="btn btn-primary btn-big" onClick={() => window.print()}>
          🖨️ 打印
        </button>
        <button className="btn btn-big" onClick={() => navigate(`/editor/${work.id}`)}>
          ✏️ 返回继续画
        </button>
        {ticketLines.length > 0 && (
          <label className="ticket-field">
            🎫 车票线路{' '}
            <select value={ticketLine?.id ?? ''} onChange={(e) => setTicketLineId(e.target.value)}>
              {ticketLines.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="ticket-field">
          ✍️ 乘客名字{' '}
          <input
            value={passenger}
            maxLength={12}
            placeholder="不填就写小乘客"
            onChange={(e) => {
              setPassenger(e.target.value)
              localStorage.setItem(PASSENGER_KEY, e.target.value)
            }}
          />
        </label>
        <span className="print-tip">小提示：打印时选「A4 纸」，会打出线路图和第二页车票</span>
      </div>
      <div className="print-sheet" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="print-sheet ticket-sheet">
        {ticket ? (
          <div className="ticket-card">
            <div className="ticket-main">
              <div className="ticket-head">
                <span className="ticket-emoji">{ticket.emoji}</span>
                <div className="ticket-title">
                  <div className="ticket-kicker">{work.name} · 乘车凭证</div>
                  <div className="ticket-line-name">{ticket.name}</div>
                </div>
                <span className="ticket-no">NO. {ticket.seat}</span>
              </div>
              <div className="ticket-route">
                <div className="ticket-stop">
                  <span className="ticket-stop-label">出发站</span>
                  <strong>{ticket.from}</strong>
                  <span>{ticket.depart} 发车</span>
                </div>
                <div className="ticket-arrow">⟶</div>
                <div className="ticket-stop ticket-stop-end">
                  <span className="ticket-stop-label">到达站</span>
                  <strong>{ticket.to}</strong>
                  <span>{ticket.arrive} 到达</span>
                </div>
              </div>
              <div className="ticket-meta">
                <span>乘客：<strong>{passenger.trim() || '小乘客'}</strong></span>
                <span>全程 {ticket.duration}</span>
                <span>{ticket.date}</span>
              </div>
              <div className="ticket-foot">票价：快乐无价 · 仅限本线路图宇宙使用</div>
            </div>
            <div className="ticket-stub">
              <span>存根</span>
              <strong>{ticket.seat}</strong>
              <span>{ticket.name}</span>
            </div>
          </div>
        ) : (
          <div className="ticket-empty">画一条至少 2 站的线路，就能打印车票啦～</div>
        )}
      </div>
    </div>
  )
}
