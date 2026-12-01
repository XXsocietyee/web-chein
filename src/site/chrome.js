// 内页共用：语言、登录入口、顶栏滚动状态。
// 文案写法：中文写在 HTML 里，英文写在同一元素的 data-en 上。
import Lenis from 'lenis'
import './nav.css'

const html = document.documentElement
let lang = 'zh'
try { lang = localStorage.getItem('chein_lang') || 'zh' } catch (e) { /* 读不到就用中文 */ }
export const EN = lang === 'en'
export const L = (zh, en) => (EN ? en : zh)

export function translate(root = document) {
  if (!EN) return
  root.querySelectorAll('[data-en]').forEach(el => { el.innerHTML = el.dataset.en })
  root.querySelectorAll('[data-en-label]').forEach(el => { el.setAttribute('aria-label', el.dataset.enLabel) })
  root.querySelectorAll('[data-en-alt]').forEach(el => { el.setAttribute('alt', el.dataset.enAlt) })
  root.querySelectorAll('[data-en-placeholder]').forEach(el => { el.setAttribute('placeholder', el.dataset.enPlaceholder) })
  // 画面里烧了字的图和视频：英文版的文件写在 data-en-src / data-en-poster 上（见 scripts/gen-inner-pages.py）
  root.querySelectorAll('[data-en-poster]').forEach(el => { el.setAttribute('poster', el.dataset.enPoster) })
  root.querySelectorAll('img[data-en-src], source[data-en-src]').forEach(el => {
    el.setAttribute('src', el.dataset.enSrc)
    if (el.tagName === 'SOURCE' && el.parentElement && el.parentElement.load) el.parentElement.load()   // preload="none"：只换地址，不下载
  })
}

// 顶栏导航：全站同一组（和 public/site-shell.js 那一套保持一致）。
// 页面 HTML 里写的是什么都会被换成这一组，所以改导航只改这里和 scripts/gen-inner-pages.py。
export const NAV = [
  { href: '/', zh: '首页', en: 'Home', on: ['/', '/index.html'] },
  { href: '/topics.html', zh: '主题', en: 'Themes', on: ['/topics.html', '/topic.html', '/topic-map.html'] },
  { href: '/ip.html', zh: '模式', en: 'Modes', on: ['/ip.html'] },
  { href: '/build.html', zh: '构建', en: 'Build', on: ['/build.html'] },
  { href: '/about.html', zh: '合作', en: 'Partner', on: ['/about.html'] },
]
export function initNav() {
  const nav = document.querySelector('.hd__nav')
  if (!nav) return
  const here = location.pathname.replace(/\/+$/, '') || '/'
  nav.replaceChildren(...NAV.map((n) => {
    const a = document.createElement('a')
    a.href = n.href; a.textContent = n.zh; a.dataset.en = n.en
    if (n.on.includes(here)) a.setAttribute('aria-current', 'page')
    return a
  }))
}

export function initChrome() {
  html.classList.add('js')
  initNav()
  initSmoothScroll()
  initClickFeedback()
  if (!document.body.classList.contains('ip')) initMagnet()
  if (EN) {
    html.lang = 'en'
    html.classList.add('en')
    const t = document.querySelector('meta[name="title-en"]')
    if (t) document.title = t.content
  }
  translate()
  const btn = document.getElementById('langBtn')
  if (btn) {
    btn.textContent = EN ? '中文' : 'EN'
    btn.addEventListener('click', () => {
      try { localStorage.setItem('chein_lang', EN ? 'zh' : 'en') } catch (e) { /* 忽略 */ }
      location.reload()
    })
  }
  try {
    if (localStorage.getItem('chein_token')) {
      const a = document.getElementById('authLink')
      if (a) { a.textContent = L('我的', 'Me'); a.href = '/account.html' }
    }
  } catch (e) { /* 隐私模式下读不到，保持“登录” */ }
  const hd = document.getElementById('hd')
  if (hd) {
    const on = () => hd.classList.toggle('is-scrolled', window.scrollY > 40)
    window.addEventListener('scroll', on, { passive: true }); on()
  }
}

// 带阻尼的滚动：手一松，页面还会顺着滑一小段再停（系统设了“减少动态效果”时不启用）
export let lenis = null
export function initSmoothScroll() {
  if (lenis || matchMedia('(prefers-reduced-motion: reduce)').matches) return lenis
  lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.4, anchors: true })
  const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf) }
  requestAnimationFrame(raf)
  window.__lenis = lenis
  return lenis
}
// 立即跳到某个位置 / 平滑滚到某个位置（有没有阻尼滚动都能用）
export function jumpTo(y) { if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }) } else window.scrollTo({ top: y, behavior: 'instant' }) }
export function glideTo(y) { if (lenis) lenis.scrollTo(y, { duration: 1.4 }); else window.scrollTo({ top: y, behavior: 'smooth' }) }

// 点击反馈：落点荡开一个小圆圈（背景地图那一圈在 field.js 里）
export function initClickFeedback() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  window.addEventListener('pointerdown', (e) => {
    const d = document.createElement('i')
    d.className = 'tap'
    d.style.left = `${e.clientX}px`; d.style.top = `${e.clientY}px`
    document.body.appendChild(d)
    d.addEventListener('animationend', () => d.remove())
  }, { passive: true })
}

// 磁吸：滚动停下来约一秒后，如果离某一屏的起点不远，页面会慢慢滑过去对齐。
// 目标：每个段落的顶部；写了 data-snap-steps="3" 的长段落，按它的三步各有一个停靠点。
export function initMagnet() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const SEL = '[data-scene], [data-snap], .pg-hero, .pg-row, .pg-two, .pg-end, .ar-why'
  let timer = 0, gliding = false, down = false
  const targets = () => {
    const out = [], y0 = window.scrollY
    document.querySelectorAll(SEL).forEach((el) => {
      const r = el.getBoundingClientRect(), n = +(el.dataset.snapSteps || 0)
      if (n > 1) for (let k = 0; k < n; k++) out.push(r.top + y0 + (r.height * (k + 0.5)) / n)
      else out.push(r.top + y0)
    })
    return out
  }
  function settle() {
    if (gliding || down || document.documentElement.classList.contains('is-playing')) return
    const ae = document.activeElement
    if (ae && /^(INPUT|TEXTAREA|SELECT|IFRAME)$/.test(ae.tagName)) return
    const y = window.scrollY, vh = window.innerHeight, max = document.documentElement.scrollHeight - vh
    let best = null, bd = vh * 0.42
    for (const t of targets()) { const d = Math.abs(Math.min(t, max) - y); if (d < bd) { bd = d; best = Math.min(t, max) } }
    if (best === null || bd < 3) return
    gliding = true
    const done = () => { setTimeout(() => { gliding = false }, 120) }
    if (lenis) lenis.scrollTo(best, { duration: 1.5, easing: (t) => 1 - Math.pow(1 - t, 3), onComplete: done })
    else { window.scrollTo({ top: best, behavior: 'smooth' }); setTimeout(done, 900) }
  }
  const arm = () => { if (gliding) return; clearTimeout(timer); timer = setTimeout(settle, 1000) }
  window.addEventListener('scroll', arm, { passive: true })
  window.addEventListener('pointerdown', () => { down = true; clearTimeout(timer) }, { passive: true })
  window.addEventListener('pointerup', () => { down = false; arm() }, { passive: true })
  window.addEventListener('wheel', () => { if (gliding && lenis) { gliding = false } }, { passive: true })
}
