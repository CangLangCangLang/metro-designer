import { useWorkStore } from '../store/workStore'
import { vehicleOf } from '../model/vehicles'

/** 空地图引导：从「放第一站」变成三步小目标，孩子做完一步勾一步 */
export function EditorHint() {
  const work = useWorkStore((s) => s.work)
  if (!work) return null

  const stations = Object.values(work.stations)
  const namedStation = stations.some((s) => !/^车站\d+$/.test(s.name))
  const runningLine = work.lines.find((l) => l.train.enabled && l.stationIds.length >= 2)
  const steps = [
    { text: '点地图放 3 个车站', done: stations.length >= 3 },
    { text: '给车站起个好玩的名字', done: namedStation },
    { text: '让小火车跑起来', done: Boolean(runningLine) },
  ]
  if (steps.every((s) => s.done)) return null

  if (stations.length === 0) {
    return (
      <div className="editor-hint">
        <div className="editor-hint-emoji">👋</div>
        <div className="editor-hint-title">开始画你的地铁吧！</div>
        <div className="editor-hint-text">
          直接<b>点地图上的任意位置</b>，就能放下第一个车站
          <br />
          继续点，车站会自动连成线路 🚇
        </div>
      </div>
    )
  }

  return (
    <div className="editor-hint editor-hint-steps">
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
