import { useEffect, useState } from 'react'
import { useWorkStore } from '../store/workStore'
import { vehicleOf } from '../model/vehicles'

/** 空地图引导：三步小目标，可随时关掉，完成两步后自动淡出 */
export function EditorHint() {
  const work = useWorkStore((s) => s.work)
  const [dismissed, setDismissed] = useState(false)
  const [fading, setFading] = useState(false)

  const stations = work ? Object.values(work.stations) : []
  const namedStation = stations.some((s) => !/^车站\d+$/.test(s.name))
  const runningLine = work?.lines.find((l) => l.train.enabled && l.stationIds.length >= 2)
  const steps = [
    { text: '点地图放 3 个车站', done: stations.length >= 3 },
    { text: '给车站起个好玩的名字', done: namedStation },
    { text: '让小火车跑起来', done: Boolean(runningLine) },
  ]
  const doneCount = steps.filter((s) => s.done).length

  useEffect(() => {
    setFading(false)
    setDismissed(work ? localStorage.getItem(`md:hintDismissed:${work.id}`) === '1' : false)
  }, [work?.id])

  useEffect(() => {
    if (dismissed || doneCount < 2) return
    const fadeTimer = window.setTimeout(() => setFading(true), 2200)
    const hideTimer = window.setTimeout(() => setDismissed(true), 3200)
    return () => {
      window.clearTimeout(fadeTimer)
      window.clearTimeout(hideTimer)
    }
  }, [dismissed, doneCount])

  if (!work || dismissed || steps.every((s) => s.done)) return null

  const close = () => {
    localStorage.setItem(`md:hintDismissed:${work.id}`, '1')
    setDismissed(true)
  }
  const cls = `editor-hint ${fading ? 'editor-hint-fade' : ''}`

  if (stations.length === 0) {
    return (
      <div className={cls}>
        <button className="editor-hint-close" title="先不看了" onClick={close}>
          ×
        </button>
        <div className="editor-hint-emoji">👋</div>
        <div className="editor-hint-title">开始画你的线路吧！</div>
        <div className="editor-hint-text">
          直接<b>点地图上的任意位置</b>，就能放下第一个车站
          <br />
          继续点，车站会自动连成线路 🚇
        </div>
      </div>
    )
  }

  return (
    <div className={`${cls} editor-hint-steps`}>
      <button className="editor-hint-close" title="先不看了" onClick={close}>
        ×
      </button>
      <div className="editor-hint-title">再玩几步就完成啦</div>
      {steps.map((s) => (
        <div key={s.text} className={`editor-hint-step ${s.done ? 'step-done' : ''}`}>
          <span>{s.done ? '✅' : '⬜'}</span>
          <span>{s.text}</span>
        </div>
      ))}
      {runningLine && (
        <div className="editor-hint-foot">
          {vehicleOf(runningLine).emoji} 你的线路正在跑，点一下小火车还会叫哦
        </div>
      )}
    </div>
  )
}
