import { useUIStore } from '../store/uiStore'
import { playSound } from './sound'

let lastAt = 0

/** 列车报站：用浏览器自带中文语音念站名；没有语音能力时退回轻提示音 */
export function speakStation(name: string): void {
  const ui = useUIStore.getState()
  if (ui.muted || !ui.announceEnabled) return
  // 多条线路同时跑时限制频率，避免一堆声音叠在一起
  const now = performance.now()
  if (now - lastAt < 2400) return
  lastAt = now

  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      playSound('open')
      return
    }
    const voices = window.speechSynthesis.getVoices()
    const zh = voices.find((v) => /^zh/i.test(v.lang))
    if (voices.length > 0 && !zh) {
      // 有语音但没有中文声库，念英文口音的中文会很怪，退回提示音
      playSound('open')
      return
    }
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(`下一站，${name}`)
    u.lang = 'zh-CN'
    u.rate = 1.05
    u.volume = 0.85
    if (zh) u.voice = zh
    window.speechSynthesis.speak(u)
  } catch {
    playSound('open')
  }
}
