// 登录 / 注册页的背景：一段傍晚街上人来人往的实拍（public/assets/video/auth-street.mp4，来源见同目录 SOURCES.md）。
// 原来这里是和别的页面一样的那张实景地图；全站同一张图不用两次，所以换成了只在这里用的一段视频。
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const v = document.createElement('video')
v.className = 'auth-field'
v.setAttribute('aria-hidden', 'true')
v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = !reduced; v.preload = 'auto'
v.poster = '/assets/video/auth-street.jpg'
v.src = '/assets/video/auth-street.mp4'
document.body.insertBefore(v, document.body.firstChild)
document.documentElement.classList.add('has-auth-field')
if (!reduced) v.play().catch(() => { /* 不让自动播放时，停在第一帧 */ })
