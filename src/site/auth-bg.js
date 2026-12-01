// 登录 / 注册 / 找回密码页的背景：我们自己的产品片里“周末品牌片”的一段（public/assets/video/product/weekend-*.mp4，
// 来源见同目录 SOURCES.md）。画面里的字是烧进去的，所以按访客选的语言取中文版或英文版。
// 先只放封面（preload="none"）；页面载入完再开始播。系统设了“减少动态效果”或开了省流量（Save-Data）时只留封面。
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const saveData = !!(navigator.connection && navigator.connection.saveData)
let lang = 'zh'
try { lang = localStorage.getItem('chein_lang') === 'en' ? 'en' : 'zh' } catch (e) { /* 读不到就用中文 */ }
const base = `/assets/video/product/weekend-${lang}`
const v = document.createElement('video')
v.className = 'auth-field'
v.setAttribute('aria-hidden', 'true')
v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none'
v.setAttribute('muted', ''); v.setAttribute('playsinline', '')
v.poster = `${base}.jpg`
// 原片是很亮的卫星图，压暗到表单读得清；找回密码页的表单没有磨砂底板，压得更暗
v.style.filter = document.querySelector('.auth-split') ? 'brightness(0.3) saturate(0.85)' : 'brightness(0.14) saturate(0.8)'
if (innerWidth > innerHeight) v.style.objectPosition = '0% 50%'   // 横屏：靠左对齐，片子左上角的标题不被裁掉一半
document.body.insertBefore(v, document.body.firstChild)
document.documentElement.classList.add('has-auth-field')
if (!reduced && !saveData) {
  const start = () => { v.src = `${base}.mp4`; v.play().catch(() => { /* 不让自动播放时，停在封面 */ }) }
  if (document.readyState === 'complete') start(); else window.addEventListener('load', start, { once: true })
  document.addEventListener('visibilitychange', () => { if (document.hidden) v.pause(); else if (v.src) v.play().catch(() => {}) })
}
