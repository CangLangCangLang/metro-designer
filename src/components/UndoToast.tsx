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

    const unsub = useWorkStore.subscribe((state) => {
      const work = state.work
      const count = work ? Object.keys(work.stations).length : 0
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
      <span>刚放了一个站？</span>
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
