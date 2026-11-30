// 城市影片：一段预先渲染好的镜头（俯瞰 → 降入楼群 → 沿街飞行），按滚动一帧一帧播放。
// 帧放在 public/assets/city-film/，旁边一个 manifest.json：
//   { "main": { "count": 360, "pattern": "main/%04d.webp" },
//     "portrait": { "count": 360, "pattern": "portrait/%04d.webp" } }   ← portrait 可省
// 没有 manifest 时返回 null，首页继续用实时生成的城市。
export async function loadFilm({ portrait = false } = {}) {
  let manifest
  try {
    const r = await fetch('/assets/city-film/manifest.json', { cache: 'no-cache' })
    if (!r.ok) return null
    manifest = await r.json()
  } catch (e) { return null }
  const clip = (portrait && manifest.portrait) || manifest.main
  if (!clip || !clip.count) return null

  const n = clip.count
  const frames = new Array(n).fill(null)
  const url = (i) => '/assets/city-film/' + clip.pattern.replace(/%0(\d)d/, (_, w) => String(i + (clip.start || 0)).padStart(+w, '0'))
  let loaded = 0
  function load(i) {
    return new Promise((resolve) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => { frames[i] = img; loaded++; resolve() }
      img.onerror = () => resolve()
      img.src = url(i)
    })
  }
  // 先粗后细：每 16 帧一张先到位（很快就能拖动），再逐级补齐
  const order = []
  const seen = new Set()
  for (let step = 16; step >= 1; step = Math.floor(step / 2)) {
    for (let i = 0; i < n; i += step) if (!seen.has(i)) { seen.add(i); order.push(i) }
  }
  const first = order.slice(0, Math.ceil(n / 16))
  await Promise.all(first.map(load))
  if (!frames[0]) return null
  ;(async () => {
    const rest = order.slice(first.length)
    for (let k = 0; k < rest.length; k += 6) await Promise.all(rest.slice(k, k + 6).map(load))
  })()

  return {
    count: n,
    get progress() { return loaded / n },
    // p：0…1 的镜头进度。返回离它最近的已加载帧
    at(p) {
      const want = Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))
      for (let d = 0; d < n; d++) {
        if (want - d >= 0 && frames[want - d]) return { index: want - d, image: frames[want - d] }
        if (want + d < n && frames[want + d]) return { index: want + d, image: frames[want + d] }
      }
      return null
    },
  }
}
