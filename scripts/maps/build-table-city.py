# AI 一屏里那张“沙盘”：苏州河口到外滩的一小片真实街区，画成细线。
# 楼的轮廓和高度、水面的岸线来自 OpenStreetMap（OpenFreeMap 瓦片，沿用 scripts/maps/cache/ 里的缓存）；
# 路线和四个点用的是主题《最后一封航海信》公开写明的起点、途经和终点（src/topicmap/routes.json）。
# 输出 public/assets/chars/table-city.json（单位：米，原点在路线中间；x 向东，y 向北）。
import json, math, os, gzip, subprocess
import mapbox_vector_tile as mvt
from shapely.geometry import Polygon, Point, LineString
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, 'scripts/maps/cache')
R = json.load(open(os.path.join(ROOT, 'src/topicmap/routes.json')))['9913801']
lons = [p[0] for p in R['route']]; lats = [p[1] for p in R['route']]
lon0, lat0 = (min(lons) + max(lons)) / 2, (min(lats) + max(lats)) / 2
RAD = 430
k = math.cos(math.radians(lat0)); ER = 6371008.8
xy = lambda lat, lon: (math.radians(lon - lon0) * ER * k, math.radians(lat - lat0) * ER)
def tile_xy(lat, lon, z=14):
    n = 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
def tile_ll(x, y, z=14):
    n = 2 ** z; return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180
circle = Point(0, 0).buffer(RAD, 48); route = LineString([xy(p[1], p[0]) for p in R['route']])
tiles = {(int(tile_xy(lat0 + dy, lon0 + dx)[0]), int(tile_xy(lat0 + dy, lon0 + dx)[1])) for dy in (-0.005, 0, 0.005) for dx in (-0.006, 0, 0.006)}
B, WATER = [], []
for X, Y in tiles:
    p = os.path.join(CACHE, f't14_{X}_{Y}.pbf')
    if not os.path.exists(p): subprocess.run(['curl', '-s', '--compressed', '--max-time', '45', f'https://tiles.openfreemap.org/planet/20261122_124456_pt/14/{X}/{Y}.pbf', '-o', p])
    raw = open(p, 'rb').read()
    if raw[:2] == b'\x1f\x8b': raw = gzip.decompress(raw)
    d = mvt.decode(raw)
    for name in ('building', 'water'):
        layer = d.get(name)
        if not layer: continue
        ext = layer['extent']
        for f in layer['features']:
            g = f['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
            for rings in polys:
                try: P = Polygon([xy(*tile_ll(X + c[0] / ext, Y + 1 - c[1] / ext)) for c in rings[0]]).buffer(0)
                except Exception: continue
                if P.is_empty: continue
                if name == 'building':
                    if P.area < 60 or not circle.contains(P.centroid): continue
                    P = P.simplify(1.5)
                    if P.geom_type != 'Polygon': continue
                    h = max(6.0, float(f['properties'].get('render_height') or 6))
                    B.append([round(h), 1 if route.distance(P) < 45 else 0] + [round(v) for c in list(P.exterior.coords)[:-1] for v in c])
                else:
                    Q = P.intersection(circle)
                    for q in (Q.geoms if hasattr(Q, 'geoms') else [Q]):
                        if q.geom_type == 'Polygon' and q.area > 400: WATER.append([round(v) for c in list(q.simplify(3).exterior.coords) for v in c])
out = {'r': RAD, 'b': B, 'water': WATER, 'route': [[round(x, 1), round(y, 1)] for x, y in route.simplify(2).coords],
       'stops': [[round(v, 1) for v in xy(s['lngLat'][1], s['lngLat'][0])] for s in R['stops'] if s['lngLat']]}
json.dump(out, open(os.path.join(ROOT, 'public/assets/chars/table-city.json'), 'w'), separators=(',', ':'))
print('buildings', len(B), 'near route', sum(b[1] for b in B), 'water rings', len(WATER), 'route pts', len(out['route']), 'stops', len(out['stops']), 'KB', os.path.getsize(os.path.join(ROOT, 'public/assets/chars/table-city.json')) // 1024)
