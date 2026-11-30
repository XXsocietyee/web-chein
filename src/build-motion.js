// 构建页第二屏「一个主题怎么做出来」：右边四步滚到哪一步，左边的示意地图就长到哪一步。
// 地点（落点位、画围栏）→ 章节（路线分三段画出来）→ 玩法（到点打卡 / 线上剧情两种点位）→ 发布（一个玩家沿路线走起来）。
// HTML 里默认四步全亮（没有脚本时看到的是完成的图），脚本接手后按滚动位置逐步点亮。
import './styles/build-motion.css'

const box = document.querySelector('.mk')
if (box) {
  const steps = [...box.querySelectorAll('.mk__step')]
  const rail = [...box.querySelectorAll('.mk__rail a')]
  let cur = -1
  const show = (n) => {
    if (n === cur) return
    cur = n
    for (let i = 1; i <= steps.length; i++) box.classList.toggle(`is-${i}`, i <= n)
    steps.forEach((el, i) => el.classList.toggle('is-on', i === n - 1))
    rail.forEach((el, i) => { el.classList.toggle('is-on', i === n - 1); el.classList.toggle('is-done', i < n - 1) })
  }
  let queued = false
  const update = () => {
    queued = false
    // 读到哪一步：哪一步的中线最靠近「视口里没被地图挡住的那一块」的中线
    const stage = box.querySelector('.mk__stage').getBoundingClientRect()
    const stacked = stage.width > innerWidth * 0.7                      // 窄屏：地图吸在上面，文字在下面走
    const mid = stacked ? (stage.bottom + innerHeight) / 2 : innerHeight / 2
    let best = 0, bd = Infinity
    steps.forEach((el, i) => { const r = el.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < bd) { bd = d; best = i } })
    show(box.getBoundingClientRect().top > innerHeight * 0.85 ? 0 : best + 1)
  }
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(update) } }
  box.classList.add('is-live')
  addEventListener('scroll', schedule, { passive: true })
  addEventListener('resize', schedule, { passive: true })
  update()
}
