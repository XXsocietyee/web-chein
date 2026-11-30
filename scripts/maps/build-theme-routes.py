# 每个主题一张真实的地图：把主题简介里“出发前”一段写明的起点、途经和各站，在 OpenStreetMap 里找到位置。
# 只用简介里公开写出来的地点（不剧透）；找不到确切位置的站只列名字、不在地图上放点。
#   - q   : 按名字查（Nominatim），approx=True 表示查到的是一片区域或一整座建筑，不是确切的站位
#   - x   : 两条路的路口（从 OpenFreeMap 的矢量瓦片里算两条路最近的那一点）
#   - hn  : 门牌号（瓦片里的 housenumber 图层，OSM 里有才有）
# 步行线用 FOSSGIS 的公共步行路由（routing.openstreetmap.de）。结果写到 src/topicmap/routes.json。
# 用法：mapenv/bin/python scripts/maps/build-theme-routes.py
import json, math, os, subprocess, sys, time, gzip, urllib.parse
import numpy as np
import mapbox_vector_tile as mvt
from shapely.geometry import LineString, Point, MultiPoint

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, 'scripts/maps/cache'); os.makedirs(CACHE, exist_ok=True)
UA = 'chein-site-routes/0.1 (website; contact via chein.ink)'
TILES = 'https://tiles.openfreemap.org/planet/20261122_124456_pt/14/{x}/{y}.pbf'

def curl(url, path, tries=4):
    if os.path.exists(path) and os.path.getsize(path) > 0: return True
    for _ in range(tries):
        r = subprocess.run(['curl', '-s', '--compressed', '--max-time', '45', '-A', UA, url, '-o', path])
        if r.returncode == 0 and os.path.exists(path) and os.path.getsize(path) > 0: return True
        time.sleep(1.5)
    if os.path.exists(path): os.remove(path)
    return False

# ── 瓦片 ──
def tile_xy(lat, lon, z=14):
    n = 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
def tile_ll(x, y, z=14):
    n = 2 ** z; return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180
_tiles = {}
def load_tile(X, Y):
    if (X, Y) in _tiles: return _tiles[(X, Y)]
    p = os.path.join(CACHE, f't14_{X}_{Y}.pbf'); out = {'roads': [], 'hn': []}
    if curl(TILES.format(x=X, y=Y), p):
        raw = open(p, 'rb').read()
        if raw[:2] == b'\x1f\x8b': raw = gzip.decompress(raw)
        try: d = mvt.decode(raw)
        except Exception: d = {}
        for name, layer in d.items():
            ext = layer['extent']
            conv = lambda c: tile_ll(X + c[0] / ext, Y + 1 - c[1] / ext)
            for f in layer['features']:
                pr, g = f['properties'], f['geometry']
                if name == 'transportation_name' and pr.get('name'):
                    for l in ([g['coordinates']] if g['type'] == 'LineString' else g['coordinates'] if g['type'] == 'MultiLineString' else []):
                        out['roads'].append((pr['name'], [conv(c) for c in l]))
                elif name == 'housenumber' and g['type'] == 'Point':
                    out['hn'].append((str(pr.get('housenumber', '')), conv(g['coordinates'])))
    _tiles[(X, Y)] = out; return out
def area_tiles(centres, pad=0.007):
    s = set()
    for lat, lon in centres:
        for dy in (-pad, 0, pad):
            for dx in (-pad, 0, pad):
                x, y = tile_xy(lat + dy, lon + dx); s.add((int(x), int(y)))
    return [load_tile(X, Y) for X, Y in sorted(s)]

R = 6371008.8
def mk_xy(lat0):
    k = math.cos(math.radians(lat0))
    return (lambda lat, lon: (math.radians(lon) * R * k, math.radians(lat) * R)), (lambda x, y: (math.degrees(y / R), math.degrees(x / (R * k))))

def road_lines(tiles, name, xy):
    return [LineString([xy(*p) for p in pts]) for n, pts in tiles if n == name and len(pts) > 1]
def crossing(tiles_roads, a, b, xy, ll):
    A, B = road_lines(tiles_roads, a, xy), road_lines(tiles_roads, b, xy)
    best = (1e9, None)
    for la in A:
        for lb in B:
            d = la.distance(lb)
            if d < best[0]:
                from shapely.ops import nearest_points
                p, q = nearest_points(la, lb); best = (d, ((p.x + q.x) / 2, (p.y + q.y) / 2))
    return ll(*best[1]) if best[1] and best[0] < 30 else None
def housenumber(tiles, road, num, xy, ll):
    lines = road_lines([r for t in tiles for r in t['roads']], road, xy)
    if not lines: return None
    cands = []
    for t in tiles:
        for n, p in t['hn']:
            if n.replace('号', '').replace('弄', '') == str(num):
                d = min(l.distance(Point(*xy(*p))) for l in lines)
                if d < 30: cands.append(p)
    return cands[0] if len(cands) == 1 else None      # 只认紧贴这条路、而且唯一的那个门牌
def street(tiles, name, centre, xy, ll, reach=900):
    from shapely.ops import linemerge, unary_union
    c = Point(*xy(*centre))
    lines = [l for l in road_lines([r for t in tiles for r in t['roads']], name, xy) if l.distance(c) < reach]
    if not lines: return None
    u = unary_union(lines)
    m = linemerge(u) if u.geom_type == 'MultiLineString' else u
    parts = list(m.geoms) if hasattr(m, 'geoms') else [m]
    return [[[round(b, 6), round(a, 6)] for a, b in (ll(x, y) for x, y in g.coords)] for g in parts if g.length > 30]
def reverse(lat, lon):
    p = os.path.join(CACHE, f'rev_{lat:.5f}_{lon:.5f}.json')
    if not os.path.exists(p):
        curl('https://nominatim.openstreetmap.org/reverse?' + urllib.parse.urlencode({'lat': lat, 'lon': lon, 'format': 'jsonv2', 'zoom': 18, 'accept-language': 'zh'}), p, 3); time.sleep(1.2)
    try:
        a = json.load(open(p)); ad = a.get('address', {})
        return (a.get('name') or '') + '/' + (ad.get('road') or '') + '/' + (ad.get('suburb') or ad.get('city_district') or '')
    except Exception: return '?'

# ── 按名字查 ──
def geocode(q, c, span=0.05):
    key = urllib.parse.quote(q, safe='') + f'_{c[0]:.2f}_{c[1]:.2f}'
    p = os.path.join(CACHE, 'geo_' + key[:150] + '.json')
    if not os.path.exists(p):
        vb = f'{c[1] - span},{c[0] + span},{c[1] + span},{c[0] - span}'
        url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'jsonv2', 'limit': 3, 'viewbox': vb, 'bounded': 1, 'accept-language': 'zh'})
        curl(url, p, 3); time.sleep(1.2)
    try: d = json.load(open(p))
    except Exception: return None
    return (float(d[0]['lat']), float(d[0]['lon'])) if d else None

def walk(points):
    key = ';'.join(f'{lon:.5f},{lat:.5f}' for lat, lon in points)
    p = os.path.join(CACHE, 'walk_' + str(abs(hash(key)) % 10 ** 12) + f'_{len(points)}.json')
    meta = p + '.key'
    if not (os.path.exists(p) and os.path.exists(meta) and open(meta).read() == key):
        if os.path.exists(p): os.remove(p)
        curl(f'https://routing.openstreetmap.de/routed-foot/route/v1/foot/{key}?overview=full&geometries=geojson', p, 3); open(meta, 'w').write(key); time.sleep(1)
    try:
        d = json.load(open(p)); r = d['routes'][0]
        return [(c[1], c[0]) for c in r['geometry']['coordinates']]
    except Exception: return None

# ── 主题（地点全部来自主题简介“出发前”一段）──
# 站：(标签, 中文, English, 怎么找, approx)。标签：'起点' '终点' '途经' 或站的序号
S = lambda tag, zh, en, how=None, approx=False: dict(tag=tag, zh=zh, en=en, how=how, approx=approx)
THEMES = [
 dict(id='9914801', street='石鼓路', city=('厦门', 'Xiamen'), area=('集美学村 · 石鼓路到龙舟池', 'Jimei School Village · Shigu Road to Longzhou Pond'), genre=('都市推理', 'Everyday mystery'), en='Clearance Sale, No Returns', c=[(24.5672, 118.0985)], total=None,
      stops=[S('起点', '石鼓路 97 号门外', 'Outside 97 Shigu Road', ('hn', '石鼓路', '97')), S('途经', '石鼓路中段', 'Middle of Shigu Road'), S('途经', '龙舟池北岸', 'North bank of Longzhou Pond', ('q', '龙舟池'), True), S('终点', '龙舟池畔西头', 'West end of the pond')]),
 dict(id='9914701', city=('西安', "Xi'an"), area=('量子晨街区 · 西影路 466 号', 'Liangzichen block · 466 Xiying Road'), genre=('都市情感推理', 'Everyday mystery'), en='Tonight We Go On', c=[(34.2234, 108.9719)], total=4,
      stops=[S(1, '量子晨 466 号入口', 'Entrance, 466 Xiying Road', ('q', '量子晨'), True), S(2, '旧水塔', 'The old water tower'), S(3, '旧烟囱', 'The old chimney'), S(4, '两座塔之间的广场边', 'Edge of the square between the two towers')]),
 dict(id='9914601', city=('上海', 'Shanghai'), area=('徐汇 · 永嘉路到建国西路', 'Xuhui · Yongjia Road to Jianguo West Road'), genre=('都市推理', 'Everyday mystery'), en='No Cat Was Ever Lost on This Street', c=[(31.2092, 121.4572)], total=None,
      stops=[S('起点', '永嘉路与陕西南路路口', 'Yongjia Road at South Shaanxi Road', ('x', '永嘉路', '陕西南路')), S('途经', '慎成里弄口', 'Entrance of Shencheng Li', ('q', '慎成里'), True), S('途经', '永嘉路 309 号嘉澜庭门外', 'Outside Jialan Court, 309 Yongjia Road', ('hn', '永嘉路', '309')), S('终点', '建国西路步高里牌楼', 'Bugao Li gateway, Jianguo West Road', ('q', '步高里'), True)]),
 dict(id='9914501', city=('上海', 'Shanghai'), area=('静安 · 延平路、新闸路、胶州路', "Jing'an · Yanping, Xinzha and Jiaozhou roads"), genre=('都市情感推理', 'Everyday mystery'), en='Someone Kept Your Appointment Tonight', c=[(31.2325, 121.4385)], total=4,
      stops=[S('起点', '武定路与延平路路口', 'Wuding Road at Yanping Road', ('x', '武定路', '延平路')), S('途经', '延平路与新闸路路口', 'Yanping Road at Xinzha Road', ('x', '延平路', '新闸路')), S('途经', '新闸路与胶州路路口', 'Xinzha Road at Jiaozhou Road', ('x', '新闸路', '胶州路')), S('终点', '胶州路上', 'On Jiaozhou Road')]),
 dict(id='9914401', city=('上海', 'Shanghai'), area=('杨浦 · 大学路与伟德路', 'Yangpu · Daxue Road and Weide Road'), genre=('都市推理', 'Everyday mystery'), en='The Last Line of the List', c=[(31.3040, 121.5105)], total=4,
      stops=[S(1, '大学路与智星路口', 'Daxue Road at Zhixing Road', ('x', '大学路', '智星路')), S(2, '大学路与锦创路口', 'Daxue Road at Jinchuang Road', ('x', '大学路', '锦创路')), S(3, '大学路与伟德路口', 'Daxue Road at Weide Road', ('x', '大学路', '伟德路')), S(4, '伟德路与锦建路口', 'Weide Road at Jinjian Road', ('x', '伟德路', '锦建路'))]),
 dict(id='9914301', street='武夷路', city=('上海', 'Shanghai'), area=('长宁 · 武夷路', 'Changning · Wuyi Road'), genre=('奇想推理', 'Whimsical mystery'), en='All the Old Things Want to Resign', c=[(31.2135, 121.4225)], total=4,
      stops=[S(1, '武夷路 155 号外侧', 'Outside 155 Wuyi Road', ('hn', '武夷路', '155')), S(2, '武夷路 168 号外侧', 'Outside 168 Wuyi Road', ('hn', '武夷路', '168')), S(3, '武夷路 196 号附近', 'Near 196 Wuyi Road', ('hn', '武夷路', '196')), S(4, '武夷路 320 弄入口外', 'Outside Lane 320, Wuyi Road', ('hn', '武夷路', '320'))]),
 dict(id='9914201', city=('上海', 'Shanghai'), area=('长宁 · 新华路一带', 'Changning · around Xinhua Road'), genre=('都市推理', 'Everyday mystery'), en='Give Me Back the Lead', c=[(31.2050, 121.4255)], total=3,
      stops=[S(1, '番禺路 381 号幸福里入口外', 'Outside Xingfu Li, 381 Panyu Road', ('q', '幸福里')), S(2, '新华路 160 号上海影城外', 'Outside Shanghai Film Art Center, 160 Xinhua Road', ('q', '上海影城')), S(3, '新华路 365 弄入口外', 'Outside Lane 365, Xinhua Road', ('hn', '新华路', '365'))]),
 dict(id='9914101', city=('上海', 'Shanghai'), area=('虹口 · 多伦路', 'Hongkou · Duolun Road'), genre=('历史悬疑', 'Historical mystery'), en='Duolun Night Proofs', c=[(31.2654, 121.4782)], total=9, special='duolun', stops=[]),
 dict(id='9914001', city=('杭州', 'Hangzhou'), area=('上城 · 中山中路到吴山', 'Shangcheng · Zhongshan Middle Road up to Wushan Hill'), genre=('家族故事 · 山路长线', 'Family story · hill walk'), en='The Painting Hidden on Wushan', c=[(30.2385, 120.1665)], total=11,
      stops=[S(1, '中山中路城楼门洞', 'The gate tower on Zhongshan Middle Road'), S(2, '药铺外门', "Outside the pharmacy's gate"), S(3, '井边院落（大井巷 22 号院）', 'Courtyard by the well, 22 Dajing Lane', ('q', '大井巷'), True), S(4, '旧铺面', 'The old shopfront'), S(5, '参号门外（大井巷 60 号）', 'Outside the ginseng shop, 60 Dajing Lane'), S(6, '环翠楼古道上山', 'Up the old path by Huancui Tower', ('q', '环翠楼')), S(7, '山上庭院（三茅观）', 'Hilltop courtyard, Sanmao Temple', ('q', '三茅观')), S(8, '步道岩壁', 'Rock face by the trail'), S(9, '积义亭', 'Jiyi Pavilion'), S(10, '亭下三龛', 'Three niches below the pavilion'), S(11, '终点亭', 'The last pavilion')]),
 dict(id='9913901', city=('南京', 'Nanjing'), area=('秦淮 · 中华门到夫子庙', 'Qinhuai · Zhonghua Gate to the Confucius Temple'), genre=('亡魂悬疑', 'Ghost mystery'), en='A Name Returned to Qinhuai', c=[(32.0180, 118.7810)], total=11,
      stops=[S(1, '中华门外', 'Outside Zhonghua Gate', ('q', '中华门'), True), S(3, '三条营小园门外', 'Outside the small garden, Santiaoying', ('q', '三条营'), True), S(4, '老门东主街', 'Main street of Laomendong', ('q', '老门东'), True), S(5, '瞻园正门外', 'Outside the main gate of Zhan Garden', ('q', '瞻园'), True), S(6, '瞻园路巷口', 'A lane off Zhanyuan Road', ('q', '瞻园路'), True), S(9, '泮池北岸', 'North bank of Pan Pool', ('q', '夫子庙'), True), S(11, '文德桥北桥头', 'North end of Wende Bridge', ('q', '文德桥'))]),
 dict(id='9913801', city=('上海', 'Shanghai'), area=('虹口 · 苏州河口到外滩源', 'Hongkou · Suzhou Creek mouth to Waitanyuan'), genre=('家族悬疑', 'Family mystery'), en='The Last Letter from the Sea', c=[(31.2445, 121.4870)], total=11,
      stops=[S('起点', '上海邮政大楼入口前', 'In front of the General Post Office Building', ('q', '上海邮政博物馆')), S('途经', '外白渡桥', 'Waibaidu Bridge', ('q', '外白渡桥')), S('途经', '乍浦路桥', 'Zhapu Road Bridge', ('q', '乍浦路桥')), S('终点', '苏州河南岸外滩源', 'Waitanyuan, south bank of Suzhou Creek', ('q', '外滩源'), True)]),
 dict(id='9913701', city=('天津', 'Tianjin'), area=('河北区 · 北安桥到意式风情区', 'Hebei District · Bei’an Bridge to the Italian Style Town'), genre=('都市怪谈', 'Urban legend mystery'), en='Shadows of Tianjin · The Seventh Testimony', c=[(39.1340, 117.1920)], total=7,
      stops=[S('起点', '北安桥北岸', 'North bank at Bei’an Bridge', ('q', '北安桥')), S('途经', '意式风情区', 'Italian Style Town', ('q', '意式风情区'), True)]),
 dict(id='9913601', city=('上海', 'Shanghai'), area=('外滩 · 海关钟楼到邮政大楼', 'The Bund · Customs House to the General Post Office'), genre=('历史悬疑', 'Historical mystery'), en='Seven Postcards Without Postmarks', c=[(31.2405, 121.4870)], total=7,
      stops=[S(1, '中山东一路 13 号（海关大楼）', 'Customs House, 13 Zhongshan East 1st Road', ('hn', '中山东一路', '13')), S(2, '中山东一路 7 号', '7 Zhongshan East 1st Road', ('hn', '中山东一路', '7')), S(3, '延安东路 34 号', '34 Yan’an East Road', ('hn', '延安东路', '34')), S(4, '河南路桥南端', 'South end of Henan Road Bridge', ('q', '河南路桥')), S(5, '北苏州路四川北路口（邮政大楼钟楼下）', 'North Suzhou Road at North Sichuan Road, under the post office clock tower', ('x', '北苏州路', '四川北路')), S(6, '上海邮政博物馆（天潼路 395 号）', 'Shanghai Postal Museum, 395 Tiantong Road', ('q', '上海邮政博物馆')), S(7, '南苏州路河边（隔河望邮政大楼）', 'South Suzhou Road riverside, facing the post office')]),
 dict(id='9913501', city=('上海', 'Shanghai'), area=('黄浦到闸北 · 江西中路到宝山路', 'Huangpu to Zhabei · Jiangxi Middle Road to Baoshan Road'), genre=('历史悬疑', 'Historical mystery'), en='For Those Who Come After', c=[(31.2395, 121.4850), (31.2610, 121.4745)], total=6,
      stops=[S(1, '江西中路北京东路口', 'Jiangxi Middle Road at Beijing East Road', ('x', '江西中路', '北京东路')), S(2, '江西中路 200 号', '200 Jiangxi Middle Road', ('hn', '江西中路', '200')), S(3, '河南中路福州路口', 'Henan Middle Road at Fuzhou Road', ('x', '河南中路', '福州路')), S(4, '山东中路汉口路口', 'Shandong Middle Road at Hankou Road', ('x', '山东中路', '汉口路')), S(5, '宝山路 584 号', '584 Baoshan Road', ('hn', '宝山路', '584')), S(6, '宝源路 209 弄', 'Lane 209, Baoyuan Road', ('hn', '宝源路', '209'))]),
 dict(id='9913401', street='常德道', city=('天津', 'Tianjin'), area=('五大道 · 常德道', 'Five Great Avenues · Changde Road'), genre=('轻喜剧推理', 'Comic mystery'), en='The Tianjin Bureau of Idle Matters', c=[(39.1085, 117.1930)], total=None,
      stops=[S('起点', '常德道 121 号茂根大楼', 'Maogen Building, 121 Changde Road', ('q', '茂根大楼')), S('途经', '常德道 107 号', '107 Changde Road', ('hn', '常德道', '107')), S('途经', '常德道 89–91 号', '89–91 Changde Road', ('hn', '常德道', '89')), S('途经', '常德道 83 号', '83 Changde Road', ('hn', '常德道', '83')), S('途经', '常德道 71 号', '71 Changde Road', ('hn', '常德道', '71')), S('终点', '常德道 69 号', '69 Changde Road', ('hn', '常德道', '69'))]),
 dict(id='9913301', street='解放北路', city=('天津', 'Tianjin'), area=('和平区 · 解放北路', 'Heping District · Jiefang North Road'), genre=('历史悬疑', 'Historical mystery'), en='Tianjin, Unsent', c=[(39.1285, 117.2070)], total=11,
      stops=[S('起点', '横滨正金银行旧址（解放北路 80 号）', 'Former Yokohama Specie Bank, 80 Jiefang North Road', ('q', '横滨正金银行')), S('途经', '汇丰银行旧址（82 号）', 'Former HSBC, No. 82', ('q', '汇丰银行旧址')), S('途经', '花旗银行旧址（90 号）', 'Former National City Bank, No. 90', ('q', '花旗银行旧址')), S('途经', '麦加利银行旧址（151–153 号）', 'Former Chartered Bank, Nos. 151–153', ('q', '麦加利银行')), S('途经', '四行储蓄会旧址（147／149 号）', 'Former Joint Savings Society, Nos. 147/149', ('q', '四行储蓄会')), S('终点', '太古洋行旧址（165 号）', 'Former Butterfield & Swire, No. 165', ('q', '太古洋行'))]),
 dict(id='9913201', city=('香港', 'Hong Kong'), area=('中环 · 天星码头到大馆', 'Central · Star Ferry Pier to Tai Kwun'), genre=('奇幻悬疑', 'Fantasy mystery'), en='The Hidden Spell of Central', c=[(22.2845, 114.1580)], total=None,
      stops=[S('起点', '中环 7 号码头（钟楼下）', 'Central Pier 7, under the clock tower', ('q', '中環天星碼頭')), S('途经', '砵典乍街石阶', 'The stone steps of Pottinger Street', ('q', '砵典乍街'), True), S('终点', '大馆', 'Tai Kwun', ('q', '大館'))]),
 dict(id='9913101', city=('上海', 'Shanghai'), area=('外滩背后 · 第二排街', 'Behind the Bund · the second row of streets'), genre=('谍战悬疑', 'Spy mystery'), en='The Bund Receipt', c=[(31.2365, 121.4855)], total=9,
      stops=[S('起点', '福州路与江西中路路口', 'Fuzhou Road at Jiangxi Middle Road', ('x', '福州路', '江西中路'))]),
 dict(id='9913001', city=('深圳', 'Shenzhen'), area=('大鹏新区 · 大鹏所城', 'Dapeng · Dapeng Fortress'), genre=('古城悬疑', 'Old-town mystery'), en='Ten Orders for the Night Watch', c=[(22.5979, 114.5077)], total=10,
      stops=[S('途经', '大鹏所城内', 'Inside Dapeng Fortress', ('q', '大鹏所城'), True), S('终点', '所城西门', 'West Gate of the fortress', ('q', '西门'))]),
 dict(id='990069', city=('上海', 'Shanghai'), area=('虹口 · 提篮桥与舟山路', 'Hongkou · Tilanqiao and Zhoushan Road'), genre=('历史纪实 · 语音导览', 'Documentary audio walk'), en='Ark on the Sea', c=[(31.2562, 121.5048)], total=5,
      stops=[S(1, '救济机构旧址', 'Former relief agency'), S(2, '限定居住区纪念碑', 'Memorial of the Designated Area'), S(3, '一户难民家庭的旧居', "A refugee family's former home"), S(4, '摩西会堂与名单墙', 'Ohel Moshe Synagogue and the Wall of Names', ('q', '上海犹太难民纪念馆')), S(5, '复建的白马咖啡馆', 'The rebuilt White Horse Café', ('q', '白马咖啡'))]),
 dict(id='990068', city=('上海', 'Shanghai'), area=('黄浦 · 南京东路', 'Huangpu · Nanjing East Road'), genre=('城市档案 · 语音导览', 'City archive audio walk'), en='Four Peaks on Nanjing Road', c=[(31.2365, 121.4770)], total=7,
      stops=[S('起点', '先施公司旧址', 'Former Sincere Department Store', ('q', '先施公司')), S('途经', '永安公司', 'Wing On Department Store', ('q', '永安百货')), S('途经', '新新公司旧址', 'Former Sun Sun Department Store', ('q', '第一食品商店')), S('途经', '大新公司旧址', 'Former The Sun Department Store', ('q', '上海市第一百货商店'))]),
]

# 简介里写明的全程距离（公里）和用时（分钟）。地图上的线只是把找到的点连起来，长度以这里为准
PUBLISHED = {'9914801': ('0.9–1.2', '75–95'), '9914701': ('0.5–0.8', '70–90'), '9914601': ('1.1–1.35', '75–95'), '9914501': ('0.75–1', '75–95'), '9914401': ('0.55–0.8', '75–95'),
  '9914301': ('0.55–0.9', '60–80'), '9914201': ('1', '65–85'), '9914101': ('0.6–0.9', '75–90'), '9914001': ('2.3–3.3', '135–175'), '9913901': ('3.6–4.7', '105–140'), '9913801': ('2.7', '130'),
  '9913701': ('2.0', '115'), '9913601': ('3', '120'), '9913501': ('4.8', '150'), '9913401': ('0.6', '80'), '9913301': ('0.7', '75'), '9913201': ('2.7', '135'), '9913101': ('1.4', '90'),
  '9913001': ('1.2–1.6', '95–110'), '990069': ('0.6', '60'), '990068': ('1.2', '70')}
out = {}
for T in THEMES:
    xy, ll = mk_xy(T['c'][0][0])
    need_tiles = bool(T.get('street')) or any(s['how'] and s['how'][0] in ('x', 'hn') for s in T['stops'])
    tiles = area_tiles(T['c']) if need_tiles else []
    roads = [r for t in tiles for r in t['roads']]
    stops = []
    if T.get('special') == 'duolun':
        D = json.load(open(os.path.join(ROOT, 'src/topicmap/duolun.json')))
        r = D['route'][::-1]                                    # 简介写的是“从旧路牌走到北端”
        stops = [dict(tag='起点', zh='多伦路旧路牌', en='The old street sign on Duolun Road', ll=[r[0][1], r[0][0]], approx=True),
                 dict(tag='终点', zh='多伦路北端', en='North end of Duolun Road', ll=[r[-1][1], r[-1][0]], approx=True)]
        line = [(p[1], p[0]) for p in r]
        sights = [dict(zh=p['zh'], en=p['en'], kind=p['kind'], kindEn=p['kindEn'], lngLat=p['lngLat']) for p in D['places']]
    else:
        sights = []
        for s in T['stops']:
            h, pos = s['how'], None
            if h:
                if h[0] == 'q':
                    for c in T['c']:
                        pos = geocode(h[1], c)
                        if pos: break
                elif h[0] == 'x': pos = crossing(roads, h[1], h[2], xy, ll)
                elif h[0] == 'hn': pos = housenumber(tiles, h[1], h[2], xy, ll)
            stops.append(dict(tag=s['tag'], zh=s['zh'], en=s['en'], ll=[round(pos[0], 6), round(pos[1], 6)] if pos else None, approx=bool(s['approx']) if pos else False))
        located = [tuple(s['ll']) for s in stops if s['ll']]
        line = walk(located) if len(located) >= 2 else None
    located = [s for s in stops if s['ll']]
    P = [xy(*s['ll']) for s in located]
    rec = dict(id=T['id'], city=T['city'][0], cityEn=T['city'][1], area=T['area'][0], areaEn=T['area'][1], genre=T['genre'][0], genreEn=T['genre'][1], titleEn=T['en'], total=T['total'], km=PUBLISHED[T['id']][0], mins=PUBLISHED[T['id']][1], sights=sights)
    if line and len(line) > 1:
        L = LineString([xy(*p) for p in line]); rec['route'] = [[round(p[1], 6), round(p[0], 6)] for p in line]; rec['length'] = round(L.length)
        for s in located: s['along'] = round(L.project(Point(*xy(*s['ll']))), 1)
        shape = L
    elif T.get('street') and street(tiles, T['street'], T['c'][0], xy, ll):
        from shapely.geometry import MultiLineString
        st = street(tiles, T['street'], T['c'][0], xy, ll); rec['street'] = st; rec['route'] = None; rec['length'] = None
        shape = MultiLineString([[xy(p[1], p[0]) for p in g] for g in st])
    elif P:
        shape = MultiPoint(P) if len(P) > 1 else Point(*P[0]); rec['route'] = None; rec['length'] = None
    else:
        shape = Point(*xy(*T['c'][0])); rec['route'] = None; rec['length'] = None
    def ring(m):
        g = shape.buffer(m, 24) if shape.geom_type in ('LineString', 'MultiLineString') else shape.buffer(m, 24).convex_hull
        if g.geom_type == 'MultiPolygon': g = g.convex_hull
        g = g.simplify(2)
        return [[round(b, 6), round(a, 6)] for a, b in (ll(x, y) for x, y in g.exterior.coords)]
    base = 110 if rec['route'] else 160
    rec['areaRing'] = ring(base); rec['walkRings'] = [dict(min=k, ring=ring(base + 75 * k)) for k in (1, 2, 3)]
    c = shape.centroid; cl = ll(c.x, c.y); rec['center'] = [round(cl[1], 6), round(cl[0], 6)]
    minx, miny, maxx, maxy = shape.buffer(base).bounds; a, b = ll(minx, miny), ll(maxx, maxy); rec['bounds'] = [[round(a[1], 6), round(a[0], 6)], [round(b[1], 6), round(b[0], 6)]]
    rec['stops'] = [dict(tag=s['tag'], zh=s['zh'], en=s['en'], lngLat=[s['ll'][1], s['ll'][0]] if s['ll'] else None, approx=s.get('approx', False), along=s.get('along')) for s in stops]
    out[T['id']] = rec
    print(T['id'], T['city'][0], 'street' if rec.get('street') else '', ' ; '.join(s['zh'][:8] + '→' + reverse(*s['ll']) for s in located))
    print('   ', f"{len(located)}/{len(stops)} located", 'route %sm' % rec['length'] if rec['route'] else 'no route', '| missing:', [s['zh'] for s in stops if not s['ll']])
json.dump(out, open(os.path.join(ROOT, 'src/topicmap/routes.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('themes', len(out), 'bytes', os.path.getsize(os.path.join(ROOT, 'src/topicmap/routes.json')))
