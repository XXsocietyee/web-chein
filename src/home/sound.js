// 声音全部现场合成，不加载任何音频文件。默认关闭，用户点了才开。
export function createSound() {
  let ctx = null, master = null, on = false

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return false
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)

    // 夜里的城市底噪：两个低频 + 一层被滤过的风
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'; lp.frequency.value = 320; lp.Q.value = 0.7
    lp.connect(master)
    ;[[55, 'sine', 0.5], [82.6, 'triangle', 0.22], [110.4, 'sine', 0.12]].forEach(([f, type, g]) => {
      const o = ctx.createOscillator(), og = ctx.createGain()
      o.type = type; o.frequency.value = f; og.gain.value = g
      o.connect(og).connect(lp); o.start()
    })
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain()
    lfo.frequency.value = 0.07; lfoG.gain.value = 120
    lfo.connect(lfoG).connect(lp.frequency); lfo.start()

    const len = ctx.sampleRate * 2
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1
    const noise = ctx.createBufferSource()
    noise.buffer = buf; noise.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'; bp.frequency.value = 800; bp.Q.value = 0.4
    const ng = ctx.createGain()
    ng.gain.value = 0.05
    noise.connect(bp).connect(ng).connect(master); noise.start()
    return true
  }

  function blip(freq, dur, gain, type = 'sine', when = 0) {
    if (!on || !ctx) return
    const t = ctx.currentTime + when
    const o = ctx.createOscillator(), g = ctx.createGain()
    o.type = type; o.frequency.setValueAtTime(freq, t)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(gain, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(ctx.destination)
    o.start(t); o.stop(t + dur + 0.02)
  }

  return {
    get on() { return on },
    toggle() {
      if (!ctx && !build()) return false
      on = !on
      if (ctx.state === 'suspended') ctx.resume()
      master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.linearRampToValueAtTime(on ? 0.16 : 0, ctx.currentTime + 0.8)
      return on
    },
    tick() { blip(980, 0.06, 0.035) },
    hover() { blip(1480, 0.035, 0.012) },
    // 调频时的提示音：离信号越近，音越高越干净
    tune(closeness) { blip(220 + closeness * 660, 0.05, 0.02 + closeness * 0.02, closeness > 0.8 ? 'sine' : 'triangle') },
    chime() { [440, 659.3, 880, 1318.5].forEach((f, i) => blip(f, 1.1, 0.05, 'sine', i * 0.09)) },
  }
}
