// IP 页：五张卡片横着转 → 往下滑走进当前卡片 → 滑到底，右边那张转过来。
import { createField, mountStyleSwitch } from '../site/field.js'
import { createSharpMap } from './sharp.js'
import { initScrub } from '../site/scrub.js'
import { initChrome, EN, translate, jumpTo, glideTo } from '../site/chrome.js'
import { MODELS } from './models.js'

initChrome()
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

const $ = (s) => document.querySelector(s)
const N = MODELS.length
const T = (m) => (EN ? m.en : m.zh)
const mod = (n, m) => ((n % m) + m) % m
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t) }
const ease = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

const ring = $('#ring'), chapter = $('#chapter'), scrim = $('#scrim'), stage = $('#stage')
const titleEl = $('.stage__title'), leadEl = $('.stage__lead'), enterBtn = $('#enter')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const readout = $('#readout'), nextbar = $('#nextbar'), idx = $('#idx'), count = $('#count')

// ── 从哪张开始：#fog、?m=fog，或旧链接 ?project=modes ──────────────────────────
const OLD = { nightwatch: 'orient', modes: 'monopoly', ipcity: 'ip' }
const q = new URLSearchParams(location.search)
const want = (location.hash || '').slice(1) || q.get('m') || OLD[q.get('project')] || ''
let abs = Math.max(0, MODELS.findIndex((m) => m.id === want))
let rot = abs, rotTarget = abs
const deep = Boolean(q.get('project')) // 旧的详情链接直接进到卡片里面

// ── 背景：真实的地图（平面 / 实景可切换），每张卡片换一种读法 ──
const field = createField($('#field'), { cityA: MODELS[abs].city, cityB: MODELS[abs].city, mode: MODELS[abs].mode, tilt: 1 })
if (!field) document.documentElement.classList.add('no-webgl')
else MODELS.forEach((m) => field.preload(m.city))
mountStyleSwitch(field, { en: EN })
// 第三种地图画法“立体”：真实的楼和街，拉近也清楚。原来的“平面”“实景”还在，三种可以随时换
const liveText = []
let sharp = null, sharpOn = false
{
  const box = document.createElement('div'); box.className = 'sharp'; box.setAttribute('aria-hidden', 'true')
  $('#field').insertAdjacentElement('afterend', box)
  try { sharp = createSharpMap(box, (i, text) => { liveText[i] = text }) } catch (e) { console.warn('[ip] 立体地图没有启动', e) }
  const sw = document.querySelector('.mapsw')
  if (sharp && sharp.ok && sw) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.style3 = '1'; b.textContent = EN ? '3D' : '立体'; b.setAttribute('aria-pressed', 'false')
    sw.appendChild(b)
    const use = (on) => {
      sharpOn = on; sharp.show(on); lastBase = null
      $('#field').style.visibility = on ? 'hidden' : ''
      if (on) sw.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); else b.setAttribute('aria-pressed', 'false')
      try { localStorage.setItem('chein_map3d', on ? '1' : '0') } catch (e) { /* 忽略 */ }
    }
    sw.addEventListener('click', (e) => { const x = e.target.closest('button'); if (x) use(x === b) })
    let saved = '1'; try { saved = localStorage.getItem('chein_map3d') || '1' } catch (e) { /* 忽略 */ }
    if (saved === '1') requestAnimationFrame(() => use(true))                      // 默认用新的这一种
  }
}
// 镜头看地图的哪里：跟路线的卡片沿真实路线走；其余的停在路线中段附近，随阅读慢慢移
const camOf = (m, p) => {
  if (m.follow) return field.along(m.city, p)
  const c = field.along(m.city, 0.5)
  return [c[0], c[1] - (p - 0.5) * 0.14]
}
let lastBase = null

// ── 卡片 ──────────────────────────
const cards = MODELS.map((m, i) => {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'card'
  el.style.setProperty('--tone', m.tone)
  el.setAttribute('aria-label', `${T(m).name}：${T(m).one}`)
  el.innerHTML = `<img src="${m.img}" alt="" draggable="false" decoding="async" /><i class="card__dim"></i>
    <span class="card__txt"><span class="card__no">${m.no}</span><span class="card__name">${esc(T(m).name)}</span>
    <span class="card__one">${esc(T(m).one)}</span><span class="card__credit">${esc(m.credit[EN ? 1 : 0])}</span></span><i class="card__tone"></i>`
  el.dataset.i = i
  ring.appendChild(el)
  return el
})
// 每张卡片上一帧写过的样式：值没变就不再写，停着不动时一帧什么都不碰
const parts = cards.map((el) => ({ el, dim: el.querySelector('.card__dim'), txt: el.querySelector('.card__txt'), s: {}, sd: {}, st: {} }))
const put = (node, cache, key, val) => { if (cache[key] !== val) { cache[key] = val; node.style[key] = val } }
MODELS.forEach((m, i) => {
  const b = document.createElement('button')
  b.type = 'button'; b.textContent = T(m).name; b.style.setProperty('--tone', m.tone)
  b.addEventListener('click', () => goTo(abs + nearest(i)))
  idx.appendChild(b)
})
const nearest = (i) => { let d = mod(i - abs + N / 2, N) - N / 2; if (d === -N / 2) d = N / 2; return Math.round(d) }

// ── 卡片里面的内容 ──────────────────────────
function block(b) {
  if (b.type === 'steps') return `<section class="blk rv"><h2>${esc(b.h)}</h2><ol class="steps">${b.items.map(([t, d]) => `<li><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join('')}</ol></section>`
  if (b.type === 'table') return `<section class="blk rv"><h2>${esc(b.h)}</h2>${b.note ? `<p class="blk__note">${esc(b.note)}</p>` : ''}<ul class="tbl">${b.rows.map(([a, c, d]) => `<li><b>${esc(a)}</b><em>${esc(c)}</em><span>${esc(d)}</span></li>`).join('')}</ul></section>`
  if (b.type === 'case') return `<section class="blk rv"><div class="case"><h2>${esc(b.h)}</h2><p class="case__sub">${esc(b.sub)}</p>${b.p.map((p) => `<p>${esc(p)}</p>`).join('')}<dl>${b.meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></div></section>`
  // 长文只露第一段，其余收起来（<details>，点一下展开）：页面上少一些字，内容一句没删
  return `<section class="blk rv prose"><h2>${esc(b.h)}</h2><p>${esc(b.p[0])}</p>${b.p.length > 1 ? `<details class="more"><summary><span>${EN ? 'Read more' : '读全文'}</span><i aria-hidden="true">+</i></summary>${b.p.slice(1).map((p) => `<p>${esc(p)}</p>`).join('')}</details>` : ''}</section>`
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } }), { rootMargin: '0px 0px -8% 0px' }) : null

function renderChapter() {
  const m = MODELS[mod(abs, N)], t = T(m), nx = MODELS[mod(abs + 1, N)]
  chapter.innerHTML = `<div class="st"></div>
  <article class="ch ch--${m.side === -1 ? 'right' : 'left'}" style="--tone:${m.tone}" aria-labelledby="chTitle"><div class="ch__in">
    <p class="ch__no rv">${m.no} / 0${N}</p>
    <h1 id="chTitle" class="rv">${esc(t.name)}</h1>
    <p class="ch__one rv">${esc(t.one)}</p>
    <p class="ch__lead rv">${esc(t.lead)}</p>
    <ul class="facts rv">${t.facts.map(([b, s]) => `<li><b>${esc(b)}</b><span>${esc(s)}</span></li>`).join('')}</ul>
    ${m.clip ? `<figure class="ch__clip rv"><canvas class="scrub" data-src="/assets/scrub/${m.clip[0]}" data-count="${m.clip[1]}"></canvas></figure>` : ''}
    ${t.blocks.map(block).join('')}
    <div class="links rv">${t.links.map(([label, href, main]) => `<a class="btn ${main ? 'btn--lamp' : 'btn--line'}" href="${href}">${esc(label)}</a>`).join('')}</div>
    <p class="ch__legal"><span>${EN ? 'Card image' : '卡片图片'}：${esc(m.credit[EN ? 1 : 0])}${EN ? ' (public domain)' : '（公有领域）'}</span>
      <a href="/terms.html">${EN ? 'Terms' : '服务条款'}</a><a href="/privacy.html">${EN ? 'Privacy' : '隐私政策'}</a><a href="/about.html">${EN ? 'Contact' : '联系我们'}</a>
      <span>&copy; 2026 上海城瘾科技有限公司</span></p>
  </div></article>
  <div class="nx"></div>`
  chapter.querySelectorAll('.rv').forEach((el) => (io ? io.observe(el) : el.classList.add('is-in')))
  initScrub(chapter)
  scrim.classList.toggle('scrim--right', m.side === -1)
  mark(mod(abs, N))
  readout.style.setProperty('--tone', m.tone)
  nextbar.firstElementChild.textContent = `${EN ? 'Next' : '下一张'} · ${T(nx).name}`
  try { history.replaceState(null, '', `${location.pathname}#${m.id}`) } catch (e) { /* 忽略 */ }
  measure()
}

// 底部的名字和页码：拖动时跟着最靠前的那张走
let marked = -1
function mark(i) {
  if (i === marked) return
  marked = i
  ;[...idx.children].forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'))
  count.textContent = `${MODELS[i].no} / 0${N}`
}

// ── 尺寸 ──────────────────────────
let vw = 0, vh = 0, cw = 0, chh = 0, cx0 = 0, cy0 = 0, E = 0, nxLen = 0, maxY = 0
function measure() {
  vw = window.innerWidth; vh = window.innerHeight
  chh = Math.min(vh * 0.62, 600); cw = chh * 0.72
  if (cw > vw * 0.68) { cw = vw * 0.68; chh = cw / 0.72 }
  // 宽屏：标题和导语在左，卡片让到它们右边；放不下就改成标题在上、卡片居中
  const html = document.documentElement
  html.classList.remove('is-compact')
  let wide = vw > 860
  if (wide) {
    const left = Math.max(titleEl.getBoundingClientRect().right, leadEl.getBoundingClientRect().right) + 28
    const need = left + cw * 0.42 + Math.sin(0.56) * cw * 2.05
    cx0 = Math.max(vw * 0.6, need)
    if (cx0 + cw / 2 > vw - 36) wide = false
  }
  if (!wide) {
    // 窄屏：卡片放在标题和底部按钮之间，矮屏幕就把卡片缩小，不让任何东西叠在一起
    html.classList.add('is-compact'); cx0 = vw * 0.5
    const top = titleEl.getBoundingClientRect().bottom + 20, bottom = vh - 104 - 60
    if (chh > bottom - top) { chh = Math.max(220, bottom - top); cw = chh * 0.72 }
    cy0 = (top + bottom) / 2
  } else cy0 = vh * 0.5
  stage.style.setProperty('--cx', `${cx0}px`)
  stage.style.setProperty('--cy', `${cy0 + chh / 2 + 16}px`)
  ring.style.perspectiveOrigin = `${cx0}px ${cy0}px`
  E = vh * 0.9; nxLen = vh * 1.2
  maxY = Math.max(1, document.documentElement.scrollHeight - vh)
}
window.addEventListener('resize', measure)
if ('ResizeObserver' in window) new ResizeObserver(measure).observe(chapter)

// ── 换卡片 ──────────────────────────
function goTo(target) {
  if (target === abs) return
  if (window.scrollY > 4) jumpTo(0)
  const onCard = document.activeElement && document.activeElement.classList.contains('card')
  abs = target; rotTarget = target
  renderChapter()
  if (onCard) cards[mod(abs, N)].focus({ preventScroll: true })   // 键盘焦点跟着转到正中的那张
}
function enter() { const y = E + vh * 0.2; if (reduced.matches) jumpTo(y); else glideTo(y) }
$('#prev').addEventListener('click', () => goTo(abs - 1))
$('#next').addEventListener('click', () => goTo(abs + 1))
enterBtn.addEventListener('click', enter)
window.addEventListener('keydown', (e) => {
  if (window.scrollY > E * 0.3 || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
  if (e.key === 'ArrowRight') goTo(abs + 1)
  else if (e.key === 'ArrowLeft') goTo(abs - 1)
  else if (e.key === 'Home') goTo(abs + nearest(0))
  else if (e.key === 'End') goTo(abs + nearest(N - 1))
  else return
  e.preventDefault()
})

// 拖动：横向拖卡片，手指走多少卡片转多少；松手带着速度滑出去，再吸附到落点最近的一张
let drag = null, vel = 0                           // vel：卡片每秒转过几张
ring.addEventListener('pointerdown', (e) => {
  if (window.scrollY > E * 0.08 || (e.pointerType === 'mouse' && e.button !== 0)) return
  drag = { x: e.clientX, y: e.clientY, rot, moved: 0, id: e.pointerId, card: e.target.closest('.card'), lastX: e.clientX, lastT: e.timeStamp, v: 0, on: false }
})
window.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return
  const dx = e.clientX - drag.x
  drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(e.clientY - drag.y))
  if (!drag.on && Math.abs(dx) > 6) { drag.on = true; ring.classList.add('is-drag') }
  if (!drag.on) return
  const per = cw * 1.05                            // 拖过这么多像素，转过一张
  rot = rotTarget = drag.rot - dx / per
  const dt = Math.max(1, e.timeStamp - drag.lastT)
  drag.v = lerp(drag.v, -(e.clientX - drag.lastX) / per / (dt / 1000), 0.5)
  drag.lastX = e.clientX; drag.lastT = e.timeStamp
  mark(mod(Math.round(rot), N))
}, { passive: true })
function settle(target) {
  rotTarget = target
  if (target !== abs) { abs = target; renderChapter() } else mark(mod(abs, N))
}
function endDrag(e) {
  if (!drag || (e && e.pointerId !== drag.id)) return
  const d = drag; drag = null
  ring.classList.remove('is-drag')
  if (!d.on) {
    // 没拖动就是点了一下；浏览器把手势收走去上下滚动（pointercancel）不算点击
    if (!d.card || d.moved >= 7 || (e && e.type === 'pointercancel')) return
    const off = nearest(+d.card.dataset.i)
    if (off === 0) enter(); else goTo(abs + off)
    return
  }
  const still = e && e.timeStamp - d.lastT > 90    // 停住再松手：不带速度
  const v = still || reduced.matches ? 0 : clamp(d.v, -9, 9)
  vel = v
  settle(Math.round(rot + clamp(v * 0.2, -2, 2)))
}
window.addEventListener('pointerup', endDrag)
window.addEventListener('pointercancel', endDrag)
ring.addEventListener('click', (e) => { if (e.detail === 0) { const c = e.target.closest('.card'); if (c) { const off = nearest(+c.dataset.i); if (off === 0) enter(); else goTo(abs + off) } } })

// 触控板横向滑动
let wheelT = 0
window.addEventListener('wheel', (e) => {
  if (window.scrollY > E * 0.08 || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
  e.preventDefault()
  rot = rotTarget = rot + e.deltaX / 700
  clearTimeout(wheelT)
  vel = 0
  mark(mod(Math.round(rot), N))
  wheelT = setTimeout(() => settle(Math.round(rot)), 130)
}, { passive: false })

window.addEventListener('hashchange', () => {
  const i = MODELS.findIndex((m) => m.id === location.hash.slice(1))
  if (i >= 0 && i !== mod(abs, N)) goTo(abs + nearest(i))
})

// ── 每一帧 ──────────────────────────
// 卡片朝目标转过去：一根弹簧，按真实时间走（60 帧和 120 帧的屏幕手感一样），到位时略微过一点再回来
const STIFF = 130, DAMP = 2 * Math.sqrt(STIFF) * 0.86
let switching = false, lastT = 0
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.05, Math.max(0, (now - lastT) / 1000) || 0.016); lastT = now
  const Y = window.scrollY
  const e = clamp(Y / E)
  const endStart = maxY - nxLen
  const x = clamp((Y - endStart) / nxLen)

  if (x >= 0.995 && !switching && endStart > E) {
    // 滑到底：右边那张已经转到正中，换成它的内容，从头开始
    switching = true
    abs += 1; rot = rotTarget = abs
    renderChapter()
    jumpTo(0)
    lastBase = null
    requestAnimationFrame(() => { switching = false })
    return
  }

  if (!(drag && drag.on)) {
    if (reduced.matches) { rot = rotTarget; vel = 0 }     // 减少动态效果：直接到位
    else if (rot !== rotTarget || vel !== 0) {
      for (let left = dt; left > 1e-5; left -= 1 / 240) {
        const h = Math.min(left, 1 / 240)
        vel += (-STIFF * (rot - rotTarget) - DAMP * vel) * h
        rot += vel * h
      }
      if (Math.abs(rot - rotTarget) < 0.0004 && Math.abs(vel) < 0.004) { rot = rotTarget; vel = 0 }
    }
  }
  const cp = clamp((Y - E) / Math.max(1, endStart - E))
  const back = smooth(x / 0.3)
  const turn = ease((x - 0.22) / 0.78)
  const rotNow = x > 0 ? abs + turn : rot
  const ee = ease(e) * (1 - back)

  parts.forEach(({ el, dim, txt, s, sd, st }, i) => {
    let d = mod(i - rotNow + N / 2, N) - N / 2
    const ad = Math.abs(d), th = d * 0.56, R = cw * 2.05
    let px = cx0 + Math.sin(th) * R, py = cy0, z = (Math.cos(th) - 1) * R
    let w = cw, h = chh, op = 1 - smooth((ad - 1.45) / 0.7), ry = th, rad = 14
    const main = ad < 0.5
    if (main) {
      w = lerp(cw, vw, ee); h = lerp(chh, vh, ee)
      px = lerp(px, vw / 2, ee); py = lerp(cy0, vh / 2, ee); z *= 1 - ee; ry *= 1 - ee; rad = lerp(14, 0, ee)
    } else {
      px += Math.sign(d) * ee * vw * 0.55
      op *= 1 - clamp(ee * 1.5)
    }
    const shown = op >= 0.01
    put(el, s, 'visibility', shown ? 'visible' : 'hidden')
    if (s.tab !== main) { s.tab = main; el.tabIndex = main ? 0 : -1 }
    if (!shown) return
    put(el, s, 'width', `${w.toFixed(1)}px`); put(el, s, 'height', `${h.toFixed(1)}px`); put(el, s, 'borderRadius', `${rad.toFixed(1)}px`)
    put(el, s, 'transform', `translate3d(${(px - w / 2).toFixed(2)}px, ${(py - h / 2).toFixed(2)}px, ${z.toFixed(2)}px) rotateY(${ry.toFixed(4)}rad)`)
    put(el, s, 'opacity', op.toFixed(3))
    put(el, s, 'zIndex', String(100 - Math.round(ad * 10)))
    // 明暗用一层黑色的透明度来调（只动合成，不重画图片）：正中最亮，越靠边越暗，走进卡片后压暗给文字让位
    put(dim, sd, 'opacity', (main ? lerp(0, 0.28, ee) : lerp(0, 0.5, clamp(ad))).toFixed(3))
    put(txt, st, 'opacity', main ? clamp(1 - ee * 2.6).toFixed(3) : '1')
  })

  const inContent = Y > E * 0.6 && x <= 0
  const ringOp = x > 0 ? back : 1 - clamp((Y - E * 0.6) / (E * 0.4 + vh * 0.75))
  ring.style.opacity = ringOp.toFixed(3)
  ring.style.pointerEvents = e < 0.08 ? 'auto' : 'none'
  ring.style.visibility = ringOp < 0.01 ? 'hidden' : 'visible'
  scrim.style.opacity = (clamp(e * 1.4) * (1 - back)).toFixed(3)
  const stOp = x > 0 ? 0 : 1 - clamp(e * 3.2)
  stage.style.opacity = stOp.toFixed(3)
  stage.style.visibility = stOp < 0.01 ? 'hidden' : 'visible'
  readout.style.opacity = inContent && e >= 1 ? '1' : '0'
  if (inContent) readout.lastElementChild.textContent = (sharpOn && liveText[mod(abs, N)]) || T(MODELS[mod(abs, N)]).readout(cp)
  nextbar.style.opacity = x > 0.03 ? '1' : '0'
  nextbar.lastElementChild.firstElementChild.style.transform = `scaleX(${x.toFixed(3)})`

  if (sharp) sharp.set({ index: Math.round(rotNow), enter: ee })
  if (field && !sharpOn) {
    const base = Math.floor(rotNow), fr = rotNow - base
    const mA = MODELS[mod(base, N)], mB = MODELS[mod(base + 1, N)]
    const pA = base === abs ? cp : 0, pB = base + 1 === abs ? cp : 0
    const ca = camOf(mA, pA), cb = camOf(mB, pB)
    const layer = fr > 0.5 ? 1 : 0
    const wide = vw > 860
    const now = layer ? mB : mA
    // 每张卡片的文字在不同的一侧，地图的俯角也不同（side：文字在左是 1，在右是 -1）
    const v = {
      cityA: mA.city, cityB: mB.city, ax: ca[0], ay: ca[1], bx: cb[0], by: cb[1], mix: fr,
      mode: now.mode, prog: layer ? pB : pA, ovLayer: layer, ovK: clamp(Math.abs(fr - 0.5) * 4 - 0.3),
      tilt: 1 - ee * (1 - (now.tilt || 0)), dim: 0.3 * ee, shift: wide ? 0.3 * ee * (now.side || 1) : 0, span: wide ? 0.26 : 0.34,
    }
    // 卡片转过一张：两层地图对调，直接到位，不要让镜头从上一座城市滑过来
    if (base !== lastBase) { field.snap(v); lastBase = base } else field.set(v)
  }
}

renderChapter()
translate(chapter)
chapter.addEventListener('toggle', () => requestAnimationFrame(measure), true)   // “读全文”展开以后页面变长，重新量一遍
requestAnimationFrame(() => {
  measure()
  if (deep) jumpTo(E + vh * 0.2)
  else if (q.get('y')) jumpTo(+q.get('y') * vh) // 调试：?y=1.5 直接滚到 1.5 屏
  else if (q.get('x')) jumpTo(maxY - nxLen + +q.get('x') * nxLen) // 调试：?x=0.5 到“下一张”过渡的一半
  frame()
})
