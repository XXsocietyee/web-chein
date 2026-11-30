# 首页“城市”一屏的浮岛：每座城市取一小块真实的街区（OpenStreetMap 的楼房轮廓和高度），做成一座悬在空中的岛。
# 上面是真实的楼，下面是一块往下收的岩体。输出 public/assets/islands/islands.bin（一段 JSON 头 + 各岛的顶点数据）。
# 光影是 Blender 烘出来的（scripts/maps/bake-islands-blender.py）：每座岛一张光照贴图，楼和楼之间有真正的软阴影。
# 用法（三步）：
#   1) mapenv/bin/python scripts/maps/build-islands.py geo      → 把各岛的三角形写到 scripts/maps/cache/isle_*.npy
#   2) blender -b --python scripts/maps/bake-islands-blender.py  → 烘光照贴图，写出每个顶点的贴图坐标
#   3) mapenv/bin/python scripts/maps/build-islands.py pack     → 合成 public/assets/islands/islands.bin 和 light-*.webp
import json, math, os, struct, subprocess, time, gzip
import numpy as np
import mapbox_vector_tile as mvt
from shapely.geometry import Polygon, Point, MultiPolygon
from shapely.ops import triangulate, unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, 'scripts/maps/cache'); os.makedirs(CACHE, exist_ok=True)
TILES = 'https://tiles.openfreemap.org/planet/20261122_124456_pt/14/{x}/{y}.pbf'
# 城市 → 取哪一块（都是主题发生的街区）
# （每座城市给几处候选，都是主题所在的街区；取楼最多的那一处）
CITIES = [('上海', 'Shanghai', [(31.2385, 121.4862), (31.2400, 121.4880), (31.2368, 121.4760), (31.2450, 121.4850)], 121.47, 31.23),
          ('杭州', 'Hangzhou', [(30.2440, 120.1660), (30.2405, 120.1690), (30.2470, 120.1640), (30.2520, 120.1660), (30.2385, 120.1640)], 120.16, 30.27),
          ('南京', 'Nanjing', [(32.0213, 118.7841), (32.0135, 118.7823)], 118.80, 32.06),
          ('天津', 'Tianjin', [(39.1290, 117.2070), (39.1352, 117.1925), (39.1085, 117.1930), (39.1250, 117.2050)], 117.20, 39.13),
          ('西安', "Xi'an", [(34.2234, 108.9719)], 108.94, 34.34), ('厦门', 'Xiamen', [(24.5690, 118.0975), (24.5665, 118.1010)], 118.09, 24.48),
          ('香港', 'Hong Kong', [(22.2826, 114.1566)], 114.16, 22.28), ('深圳', 'Shenzhen', [(22.5979, 114.5077)], 114.06, 22.54)]
RADIUS = 215

def curl(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return True
    for _ in range(5):
        r = subprocess.run(['curl', '-s', '--compressed', '--max-time', '45', '-A', 'chein-site-routes/0.1', url, '-o', path])
        if r.returncode == 0 and os.path.exists(path) and os.path.getsize(path) > 0: return True
        time.sleep(1.5)
    return False
def tile_xy(lat, lon, z=14):
    n = 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
def tile_ll(x, y, z=14):
    n = 2 ** z; return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180

def buildings(lat0, lon0):
    R = 6371008.8; k = math.cos(math.radians(lat0))
    xy = lambda lat, lon: ((math.radians(lon - lon0)) * R * k, (math.radians(lat - lat0)) * R)
    tiles = set()
    for dy in (-0.004, 0, 0.004):
        for dx in (-0.004, 0, 0.004):
            x, y = tile_xy(lat0 + dy, lon0 + dx); tiles.add((int(x), int(y)))
    out = []
    for X, Y in tiles:
        p = os.path.join(CACHE, f't14_{X}_{Y}.pbf')
        if not curl(TILES.format(x=X, y=Y), p): continue
        raw = open(p, 'rb').read()
        if raw[:2] == b'\x1f\x8b': raw = gzip.decompress(raw)
        layer = mvt.decode(raw).get('building')
        if not layer: continue
        ext = layer['extent']
        for f in layer['features']:
            g = f['geometry']; polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
            for rings in polys:
                try:
                    P = Polygon([xy(*tile_ll(X + c[0] / ext, Y + 1 - c[1] / ext)) for c in rings[0]], [[xy(*tile_ll(X + c[0] / ext, Y + 1 - c[1] / ext)) for c in r] for r in rings[1:]]).buffer(0)
                except Exception: continue
                if P.is_empty or P.area < 25: continue
                if P.centroid.distance(Point(0, 0)) > RADIUS: continue
                h = float(f['properties'].get('render_height') or 6); b = float(f['properties'].get('render_min_height') or 0)
                for q in (P.geoms if P.geom_type == 'MultiPolygon' else [P]): out.append((q, max(6.0, h) * 1.25, b * 1.25))
    return out

def island(lat0, lon0, seed):
    rng = np.random.default_rng(seed)
    B = buildings(lat0, lon0)
    V = []   # 每个顶点：x y z nx ny nz u v kind seed
    def tri(a, b, c, n, uv, kind, sd):
        for p, t in zip((a, b, c), uv): V.append((*p, *n, *t, kind, sd))
    for P, h, b in B:
        sd = int(rng.integers(0, 255))
        for T in triangulate(P):                                    # 屋顶
            if not P.contains(T.representative_point()): continue
            c = list(T.exterior.coords)[:3]
            tri(*[(x, h, -y) for x, y in c], (0, 1, 0), [(0, 0)] * 3, 1, sd)
        for ring in [P.exterior, *P.interiors]:                     # 墙
            pts = list(ring.coords); u = 0.0
            for (x0, y0), (x1, y1) in zip(pts[:-1], pts[1:]):
                L = math.hypot(x1 - x0, y1 - y0)
                if L < 0.3: continue
                nx, nz = (y1 - y0) / L, (x1 - x0) / L                # 朝外（外环是逆时针）
                if ring is not P.exterior: nx, nz = -nx, -nz
                a, bq, c, d = (x0, b, -y0), (x1, b, -y1), (x1, h, -y1), (x0, h, -y0)
                tri(a, bq, c, (nx, 0, nz), [(u, b), (u + L, b), (u + L, h)], 0, sd); tri(a, c, d, (nx, 0, nz), [(u, b), (u + L, h), (u, h)], 0, sd)
                u += L
    # 岛的轮廓：跟着街区走的一块不规则的地
    foot = unary_union([P.buffer(16) for P, _, _ in B] + [Point(0, 0).buffer(RADIUS * 0.45)]).buffer(-6)
    if foot.geom_type == 'MultiPolygon': foot = max(foot.geoms, key=lambda g: g.area)
    foot = Polygon(foot.exterior).simplify(7)
    for T in triangulate(foot):                                     # 地面
        if not foot.contains(T.representative_point()): continue
        c = list(T.exterior.coords)[:3]
        tri(*[(x, 0, -y) for x, y in c], (0, 1, 0), [(0, 0)] * 3, 3, 0)
    ring = np.array(foot.exterior.coords[:-1]); cx, cy = foot.centroid.x, foot.centroid.y
    layers = [(0, 1.0), (-22, 0.86), (-60, 0.6), (-105, 0.33), (-150, 0.0)]   # 往下一层层收成一个尖
    rings = []
    for d, s in layers:
        j = 1 + (rng.random(len(ring)) - 0.5) * (0.22 if 0 < s < 1 else 0)
        rings.append([((x - cx) * s * jj + cx, d - (rng.random() * 10 if 0 < s < 1 else 0), -((y - cy) * s * jj + cy)) for (x, y), jj in zip(ring, j)])
    for A, Bq in zip(rings[:-1], rings[1:]):
        n = len(A)
        for i in range(n):
            a, b2, c, d = np.array(A[i]), np.array(A[(i + 1) % n]), np.array(Bq[(i + 1) % n]), np.array(Bq[i])
            for t in ((a, d, c), (a, c, b2)):
                nn = np.cross(t[1] - t[0], t[2] - t[0]); ln = np.linalg.norm(nn)
                if ln < 1e-6: continue
                nn /= ln
                if np.dot(nn, t[0] - np.array([cx, t[0][1], -cy])) < 0: nn = -nn; t = (t[0], t[2], t[1])
                tri(*[tuple(p) for p in t], tuple(nn), [(0, 0)] * 3, 2, 0)
    A = np.array(V, dtype=np.float64)
    return A, len(B)

import sys
from PIL import Image
MODE = sys.argv[1] if len(sys.argv) > 1 else 'geo'
OUT = os.path.join(ROOT, 'public/assets/islands'); os.makedirs(OUT, exist_ok=True)
if MODE == 'geo':
    meta = []
    for i, (zh, en, cands, glon, glat) in enumerate(CITIES):
        lat, lon = max(cands, key=lambda c: len(buildings(*c)))
        A, nb = island(lat, lon, 7 + i)
        np.save(os.path.join(CACHE, f'isle_{i}.npy'), A.astype(np.float32))
        meta.append({'zh': zh, 'en': en, 'lon': glon, 'lat': glat, 'verts': len(A)})
        print(zh, 'buildings', nb, 'triangles', len(A) // 3)
    json.dump(meta, open(os.path.join(CACHE, 'isle_meta.json'), 'w'), ensure_ascii=False)
else:
    meta = json.load(open(os.path.join(CACHE, 'isle_meta.json')))
    head = {'cities': [], 'stride': 19}; blobs = []; off = 0
    for i, c in enumerate(meta):
        A = np.load(os.path.join(CACHE, f'isle_{i}.npy')).astype(np.float64); n = len(A)
        uv2 = np.load(os.path.join(CACHE, f'isle_{i}_uv2.npy')); assert len(uv2) == n, (c['zh'], len(uv2), n)
        pos = np.clip(np.round(A[:, 0:3] * 10), -32767, 32767).astype('<i2')          # 分米
        nor = np.clip(np.round(A[:, 3:6] * 127), -127, 127).astype('i1')
        uv = np.clip(np.round(A[:, 6:8] * 10), -32767, 32767).astype('<i2')
        ks = A[:, 8:10].astype('u1')
        lm = np.clip(np.round(uv2 * 65535), 0, 65535).astype('<u2')                    # 光照贴图坐标
        blob = pos.tobytes() + uv.tobytes() + lm.tobytes() + nor.tobytes() + ks.tobytes()
        blob += b'\0' * ((4 - len(blob) % 4) % 4)
        im = Image.open(os.path.join(CACHE, f'isle_{i}_light.png')).convert('RGB')
        im.save(os.path.join(OUT, f'light-{i}.webp'), 'WEBP', quality=86, method=6)
        head['cities'].append({**c, 'offset': off, 'light': f'/assets/islands/light-{i}.webp'}); blobs.append(blob); off += len(blob)
        print(c['zh'], 'KB', len(blob) // 1024, 'light KB', os.path.getsize(os.path.join(OUT, f'light-{i}.webp')) // 1024)
    hj = json.dumps(head, ensure_ascii=False).encode('utf-8'); hj += b' ' * ((4 - len(hj) % 4) % 4)
    with open(os.path.join(OUT, 'islands.bin'), 'wb') as f:
        f.write(struct.pack('<I', len(hj))); f.write(hj)
        for b in blobs: f.write(b)
    print('total KB', (4 + len(hj) + off) // 1024)
