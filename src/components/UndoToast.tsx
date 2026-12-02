import { useEffect, useState } from 'react'
import { useWorkStore } from '../store/workStore'

/** 刚放下车站后，短暂给出「点错了？撤销」的大按钮，孩子不用去找工具栏 */
export function UndoToast() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    let workId: string | undefined
    let prevCount = 0
    let timer = 0

    const show = () => {
      setVisible(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setVisible(false), 4500)
    }

    // 站点 + 转折点都算「刚放下的点」，放错折点也能一键撤销
    const pointCount = (work: ReturnType<typeof useWorkStore.getState>['work']) => {
      if (!work) return 0
      let n = Object.keys(work.stations).length
      for (const l of work.lines) {
        for (const arr of Object.values(l.waypoints ?? {})) n += arr.length
      }
      return n
    }

    const unsub = useWorkStore.subscribe((state) => {
      const work = state.work
      const count = pointCount(work)
      if (work?.id !== workId) {
        workId = work?.id
        prevCount = count
        return
      }
      if (count > prevCount) show()
      prevCount = count
    })

    return () => {
      unsub()
      window.clearTimeout(timer)
    }
  }, [])

  if (!visible) return null

  return (
    <div className="undo-toast">
      <span>刚放了一个点？</span>
      <button
        className="btn btn-sm btn-primary"
        onClick={() => {
          useWorkStore.getState().undo()
          setVisible(false)
        }}
      >
        ↩️ 点错了，撤销
      </button>
      <button className="btn btn-sm" onClick={() => setVisible(false)}>
        ✖️
      </button>
    </div>
  )
}
