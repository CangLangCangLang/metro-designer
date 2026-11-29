import { useUIStore } from '../store/uiStore'

export type FunSound = 'pop' | 'honk' | 'open' | 'dice'

let ctx: AudioContext | null = null

function tone(freq: number, duration: number, delay: number, gain: number, type: OscillatorType = 'sine') {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const vol = ctx.createGain()
  const start = ctx.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  vol.gain.setValueAtTime(0.0001, start)
  vol.gain.exponentialRampToValueAtTime(gain, start + 0.012)
  vol.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(vol)
  vol.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

/** 轻量音效：全部用 Web Audio 现场合成，不引入音频文件 */
export function playSound(kind: FunSound): void {
  if (useUIStore.getState().muted) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    if (kind === 'pop') {
      tone(660, 0.1, 0, 0.045)
      tone(990, 0.12, 0.06, 0.025)
    } else if (kind === 'honk') {
      tone(330, 0.18, 0, 0.05, 'square')
      tone(440, 0.18, 0.2, 0.05, 'square')
    } else if (kind === 'open') {
      tone(523, 0.12, 0, 0.035)
      tone(659, 0.12, 0.1, 0.035)
      tone(784, 0.2, 0.2, 0.035)
    } else {
      tone(880, 0.06, 0, 0.03, 'triangle')
      tone(1174, 0.08, 0.05, 0.03, 'triangle')
    }
  } catch {
    // 浏览器不支持音频时静默失败，不影响画画
  }
}
