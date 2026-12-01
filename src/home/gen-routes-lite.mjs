// 首页只要每条路线的城市、片区、里程和各站名字；整份 src/topicmap/routes.json 有 1.2 MB（街道坐标），不能进首页。
// 这个脚本把首页用得到的几项抽出来，写到 src/home/routes-lite.json。路线数据变了就重跑一次：
//   node src/home/gen-routes-lite.mjs
// 首页上的城市数、路线数都是从这份文件数出来的，页面里没有写死的数字。
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const read = (p) => JSON.parse(readFileSync(resolve(here, p), 'utf8'))
const routes = read('../topicmap/routes.json')
const photos = read('../topicmap/photos.json')

const lite = Object.values(routes).map((r) => ({
  id: String(r.id),
  city: r.city, cityEn: r.cityEn,
  titleEn: r.titleEn,
  area: r.area, areaEn: r.areaEn,
  km: r.km, mins: r.mins, total: r.total,
  stops: (r.stops || []).map((s, i) => {
    const ph = (photos[r.id] || {})[i]
    return { zh: s.zh, en: s.en, ...(ph ? { photo: ph.src, credit: ph.credit, page: ph.page } : {}) }
  }),
}))

writeFileSync(resolve(here, 'routes-lite.json'), JSON.stringify(lite) + '\n')
console.log(`routes-lite.json: ${lite.length} routes, ${new Set(lite.map((r) => r.city)).size} cities`)
