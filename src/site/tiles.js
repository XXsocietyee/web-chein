// 地图的矢量瓦片从哪儿取。
// 线上（chein.ink）走本站自己的 /tiles/ 转发（nginx.chein.ink.conf 里的 location /tiles/，带缓存）：
// 服务器的安全策略只允许连本站，国内直连国外的瓦片主机也不稳。
// 本机预览，或者服务器上还没配转发时，直接连 OpenFreeMap。
const DIRECT = 'https://tiles.openfreemap.org'
let proxy = /(^|\.)chein\.ink$/.test(location.hostname) || new URLSearchParams(location.search).has('tileproxy')
const own = () => location.origin + '/tiles'
export const tileUrl = () => (proxy ? own() : DIRECT) + '/planet'
export const transformRequest = (url) => ({ url: proxy && url.startsWith(DIRECT) ? own() + url.slice(DIRECT.length) : url })
// 转发不通（没配、挂了）就改回直连，只改一次。判断“不通”：瓦片目录本身（/tiles/planet）读不到，
// 或者一块瓦片都还没画出来就已经连着错了三次。个别瓦片出错不算。
export function watchTiles(map, sourceId = 'omt') {
  let done = false, bad = 0, good = 0
  const direct = () => { done = true; proxy = false; const s = map.getSource(sourceId); if (s && s.setUrl) s.setUrl(DIRECT + '/planet') }
  map.on('data', (e) => { if (e.sourceId === sourceId && e.tile && e.tile.state === 'loaded') good++ })
  map.on('error', (e) => {
    if (!proxy || done || !e) return
    const url = String((e.error && e.error.url) || ''), msg = String((e.error && e.error.message) || '')
    if (/\/tiles\/planet$/.test(url) || (e.sourceId === sourceId && !e.tile)) return direct()
    if ((url.includes('/tiles/') || msg.includes('/tiles/')) && !good && ++bad >= 3) direct()
  })
}
