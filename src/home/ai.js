// 首页“AI”一屏。画面不在这里：还是那条夜里的街（public/city），镜头走到人行道上，
// 路上的导航箭头、店门口的全息店主、天气、分岔的路线都画在城里（那边的 chein.js）。
// 这里只管三件事：四样轮着演（点左边的名字可以自己切）；天气的四个图标；
// 把贴在那几样东西旁边的字（下一站、店主说的话、剧情分支）摆到城市画面传回来的位置上。
export function initAI({ EN = false, reduced = false } = {}) {
  const $ = (id) => document.getElementById(id)
  const list = $('aiList'), lay = $('ailay'), chips = $('aiChips'), say = $('aiSay'), sec = $('ai')
  const api = { focus: 'guide', weather: 'clear', place() {} }
  if (!list || !lay || !sec) return api
  const L = (zh, en) => (EN ? en : zh)
  const txt = list.closest('.ai__txt')
  const ICON = {
    clear: '<svg viewBox="0 0 20 20"><path d="M13.5 3.5a6.5 6.5 0 1 0 3 9.6A5.4 5.4 0 0 1 13.5 3.5z"/></svg>',
    rain: '<svg viewBox="0 0 20 20"><path d="M5.5 11.5a3.5 3.5 0 0 1 .6-6.9 4.6 4.6 0 0 1 8.7 1.3 2.9 2.9 0 0 1-.3 5.6z"/><path d="M7 14l-1 3M10.5 14l-1 3M14 14l-1 3"/></svg>',
    fog: '<svg viewBox="0 0 20 20"><path d="M3 6h14M5 10h12M3 14h11"/></svg>',
    snow: '<svg viewBox="0 0 20 20"><path d="M10 2.5v15M3.5 6.2l13 7.6M16.5 6.2l-13 7.6"/></svg>',
  }
  const WXN = { clear: L('晴', 'Clear'), rain: L('雨', 'Rain'), fog: L('雾', 'Fog'), snow: L('雪', 'Snow') }
  chips.innerHTML = Object.keys(ICON).map((k) => `<button type="button" data-w="${k}" aria-label="${WXN[k]}" title="${WXN[k]}">${ICON[k]}</button>`).join('')
  const LINES = EN
    ? ['Someone left something here for you tonight.', 'The door you want is at the next corner.', 'It is raining. Take the covered side.']
    : ['今晚有人在这儿给你留了东西。', '你要找的那扇门，在下一个路口。', '下雨了，走有雨棚的那一侧。']
  const ORDER = ['guide', 'npc', 'weather', 'script'], HOLD = { guide: 5200, npc: 6800, weather: 7600, script: 5600 }, WX = ['rain', 'fog', 'snow']
  let at = 0, timer = 0, wxTimer = 0, typer = 0, line = -1, seen = false
  const setWeather = (w) => { api.weather = w; chips.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.w === w)) }
  const type = () => {
    clearInterval(typer)
    line = (line + 1) % LINES.length
    const s = LINES[line]; let n = 0
    say.textContent = ''
    if (reduced) { say.textContent = s; return }
    typer = setInterval(() => { say.textContent = s.slice(0, ++n); if (n >= s.length) clearInterval(typer) }, 55)
  }
  function play(k, keepWeather = false) {
    clearInterval(wxTimer)
    api.focus = k
    txt.dataset.focus = lay.dataset.focus = k
    list.querySelectorAll('li').forEach((li) => li.classList.toggle('is-on', li.dataset.k === k))
    if (k === 'npc') setTimeout(type, 900)                        // 等它从脚到头显出来再开口
    if (k === 'weather') {
      if (!keepWeather) { let n = 0; setWeather(WX[0]); if (!reduced) wxTimer = setInterval(() => setWeather(WX[++n % WX.length]), 2500) }
    } else if (!keepWeather) setWeather('clear')
  }
  const next = (k) => {
    clearTimeout(timer)
    if (k) at = ORDER.indexOf(k)
    play(ORDER[at])
    timer = setTimeout(() => { at = (at + 1) % ORDER.length; next() }, (k ? 5000 : 0) + HOLD[ORDER[at]])
  }
  list.querySelectorAll('li').forEach((li) => {
    li.tabIndex = 0
    const go = () => next(li.dataset.k)
    li.addEventListener('click', go)
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } })
  })
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return
    clearTimeout(timer); at = ORDER.indexOf('weather'); play('weather', true); setWeather(b.dataset.w)
    timer = setTimeout(() => { at = (at + 1) % ORDER.length; next() }, 10000)
  })
  setWeather('clear')
  // 滚到这一屏才开始轮；离开就停，天气回到晴
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { if (!seen) { seen = true; at = 0 } next(ORDER[at]) }
      else { clearTimeout(timer); clearInterval(wxTimer); clearInterval(typer); setWeather('clear') }
    }), { threshold: 0.35 }).observe(sec)
  } else next('guide')

  // 城市画面每一帧把三处的屏幕位置传回来（0–1，第三个数是露出多少）；字就摆在那儿
  const nav = lay.querySelector('.ailay__nav'), bub = lay.querySelector('.ailay__say'), node = lay.querySelector('.ailay__node')
  const put = (el, p, dx, dy, on, toLeft = false) => {
    const show = !!p && p[2] > 0.35 && on
    el.classList.toggle('is-on', show)
    if (show) el.style.transform = `translate3d(${(p[0] * window.innerWidth + dx).toFixed(1)}px, ${(p[1] * window.innerHeight + dy).toFixed(1)}px, 0)` + (toLeft === 'mid' ? ' translateX(-50%)' : toLeft ? ' translateX(-100%)' : '')
  }
  api.place = (out, k) => {
    lay.style.opacity = k.toFixed(3)
    lay.style.visibility = k < 0.01 ? 'hidden' : 'visible'
    if (!out || k < 0.01) return
    put(nav, out.nav, 0, -40, api.focus !== 'script', 'mid')        // 写在远处那几个箭头的上方，不挡左边的字和店门口的人
    put(bub, out.npc, 26, -74, api.focus === 'npc')
    put(node, out.node, 22, -8, api.focus === 'script')
  }
  return api
}
