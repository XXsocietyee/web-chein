// 内页背景：和首页同一座城。页面往下滚，镜头从俯瞰降进街道再往前飞。
import data from '../web/live-games.json'

const all = [...data.topics, ...data.templates]
const ids = [9914101, 9913101, 9914001, 9913901, 9913701, 9914701, 9914801, 9914601, 9913801, 9913601, 990051, 9913501]
const stories = ids.map((id) => all.find((s) => s.id === id)).filter(Boolean)
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const state = { T: 2, px: 0, py: 0, pointerIn: false, lightOn: false, dragging: false, tune: 0, locked: false, reduced, backdrop: true }

let ok = false
try { ok = !!document.createElement('canvas').getContext('webgl2') } catch (e) { ok = false }
if (ok) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:-1;display:block'
  document.body.prepend(canvas)
  const onScroll = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    state.T = 2 + Math.min(1, window.scrollY / max) * 1.5
  }
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll)
  import('./world.js')
    .then((m) => m.createWorld({ canvas, stories, state }))
    .then((w) => w.start())
    .catch((err) => { console.warn('[backdrop] 3D 背景没有启动', err); canvas.remove() })
}
