// 首页“AI”一屏：左边一个标题和四个名字，轮着亮（点名字可以自己切）；滚到这一屏才开始轮，离开就停。
// （原来贴在三维城市里的那几样东西——路上的箭头、店主说的话、天气——随着那座城一起从首页拿掉了。）
export function initAI({ reduced = false } = {}) {
  const $ = (id) => document.getElementById(id)
  const list = $('aiList'), sec = $('ai')
  if (!list || !sec) return
  const txt = list.closest('.ai__txt')
  const ORDER = ['guide', 'npc', 'weather', 'script'], HOLD = { guide: 5200, npc: 6800, weather: 7600, script: 5600 }
  let at = 0, timer = 0, seen = false
  function play(k) {
    txt.dataset.focus = k
    list.querySelectorAll('li').forEach((li) => li.classList.toggle('is-on', li.dataset.k === k))
  }
  const next = (k) => {
    clearTimeout(timer)
    if (k) at = ORDER.indexOf(k)
    play(ORDER[at])
    if (reduced) return                                             // 减少动效：不自己轮，点哪个亮哪个
    timer = setTimeout(() => { at = (at + 1) % ORDER.length; next() }, (k ? 5000 : 0) + HOLD[ORDER[at]])
  }
  list.querySelectorAll('li').forEach((li) => {
    li.tabIndex = 0
    const go = () => next(li.dataset.k)
    li.addEventListener('click', go)
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } })
  })
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { if (!seen) { seen = true; at = 0 } next(ORDER[at]) }
      else clearTimeout(timer)
    }), { threshold: 0.35 }).observe(sec)
  } else next('guide')
}
