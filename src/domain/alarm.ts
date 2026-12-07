/** Trois bips et une vibration ; silencieux si le navigateur ne le permet pas. */
export function playAlarm(): void {
  navigator.vibrate?.([300, 150, 300, 150, 300])
  const Ctx = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return
  try {
    const ctx = new Ctx()
    for (let k = 0; k < 3; k++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = 880
      const t = ctx.currentTime + k * 0.45
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.32)
    }
    setTimeout(() => void ctx.close(), 2000)
  } catch {
    /* Son indisponible : la vibration et le message suffisent. */
  }
}
