# 主题地图的示例数据：多伦路（主题《多伦夜稿》在简介里写明的那条街）。
# 输入：OpenFreeMap 矢量瓦片解出来的道路和地点（dl.json，见 scripts/maps/ 说明）；输出：src/topicmap/duolun.json
# 路线 = 多伦路本身的中线；地点 = OpenStreetMap 里标在这条街上的公开地标（不是关卡位置）。
import json, math, sys
import numpy as np
from shapely.geometry import LineString
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
R = 6371008.8
LAT0 = 31.2654
def xy(lat, lon): return (math.radians(lon) * R * math.cos(math.radians(LAT0)), math.radians(lat) * R)
def ll(x, y): return (math.degrees(y / R), math.degrees(x / (R * math.cos(math.radians(LAT0)))))
segs = {r['class']: r['pts'] for r in d['roads']}
path = segs['path']; head = segs.get('secondary', [])
if path[0][0] < path[-1][0]: path = path[::-1]                  # 从北口（四川北路）走到东南口
pts = ([p for p in (head if head and head[0][0] > head[-1][0] else head[::-1])][:-1] if head else []) + path
P = np.array([xy(*p) for p in pts])
seg = np.linalg.norm(np.diff(P, axis=0), axis=1); cum = np.concatenate([[0], np.cumsum(seg)]); total = float(cum[-1])
def project(lat, lon):
    q = np.array(xy(lat, lon)); best = (1e9, 0)
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]; t = float(np.clip(np.dot(q - a, b - a) / max(1e-9, np.dot(b - a, b - a)), 0, 1))
        dd = float(np.linalg.norm(a + (b - a) * t - q))
        if dd < best[0]: best = (dd, float(cum[i] + seg[i] * t))
    return best
WANT = [('公咖书社', 'Gongka Bookshop', '书店', 'Bookshop'), ('孔公馆', 'Kong Residence', '历史建筑', 'Historic house'),
        ('汤公馆', 'Tang Residence', '历史建筑', 'Historic house'), ('薛公馆', 'Xue Residence', '历史建筑', 'Historic house'),
        ('上海基督教鸿德堂', 'Fitch Memorial Church', '教堂', 'Church'), ('上海多伦现代美术馆', 'Duolun Museum of Modern Art', '美术馆', 'Art museum')]
places = []
for zh, en, kind, kind_en in WANT:
    p = next(x for x in d['pois'] if x['name'] == zh)
    off, along = project(*p['ll'])
    places.append({'zh': zh.replace('上海基督教', '').replace('上海', ''), 'en': en, 'kind': kind, 'kindEn': kind_en,
                   'lngLat': [round(p['ll'][1], 6), round(p['ll'][0], 6)], 'along': round(along, 1), 'off': round(off, 1)})
places.sort(key=lambda x: x['along'])
for i, p in enumerate(places): p['fromPrev'] = round(p['along'] - (places[i - 1]['along'] if i else 0), 0)
# 活动范围：这条街两侧约 110 米；另外三圈是从街上走 1、2、3 分钟能到的范围（每分钟 75 米）
line = LineString([tuple(p) for p in P])
def ring_of(m):
    g = line.buffer(m, 24).simplify(1.5); r = [ll(x, y)[::-1] for x, y in g.exterior.coords]
    return [[round(a, 6), round(b, 6)] for a, b in r]
hull = ring_of(110)
walk_rings = [{'min': k, 'ring': ring_of(75 * k)} for k in (1, 2, 3)]
# 每个路线点的行进方向（度，0 北 90 东），给镜头用
def bearing_at(along):
    i = int(np.clip(np.searchsorted(cum, along) - 1, 0, len(P) - 2)); v = P[i + 1] - P[i]
    return round(math.degrees(math.atan2(v[0], v[1])) % 360, 1)
for p in places:
    p['bearing'] = bearing_at(p['along'])
    # 从街上看向这个地点的方向（镜头站在街这一边，地点在正前方）
    q = np.array(xy(p['lngLat'][1], p['lngLat'][0])); f = line.interpolate(line.project(__import__('shapely.geometry', fromlist=['Point']).Point(*q)))
    v = q - np.array([f.x, f.y]); p['face'] = round(math.degrees(math.atan2(v[0], v[1])) % 360, 1)
json.dump({'id': '9914101', 'street': '多伦路', 'streetEn': 'Duolun Road', 'length': round(total), 'walkMin': round(total / 75),
           'route': [[round(p[1], 6), round(p[0], 6)] for p in pts], 'cum': [round(float(c), 1) for c in cum],
           'area': hull, 'walkRings': walk_rings, 'places': places,
           'source': 'OpenStreetMap contributors, via OpenFreeMap vector tiles'}, open(out, 'w'), ensure_ascii=False, indent=1)
print('route m', round(total), 'pts', len(pts)); [print(p['zh'], p['along'], p['off'], p['fromPrev'], p['bearing']) for p in places]
