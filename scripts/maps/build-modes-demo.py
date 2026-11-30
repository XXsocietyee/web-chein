# 模式页的演示数据（都在上海苏州河口到外滩这一片，位置来自 OpenStreetMap）：
#   shops     自由探索：十几家真实门店的位置（只取位置，不写店名）
#   landmarks IP 入城：几座真实的地标
# 输出 src/modes/demo.json。用法：mapenv/bin/python scripts/maps/build-modes-demo.py
import json, math, os, gzip, subprocess, time, urllib.parse
import mapbox_vector_tile as mvt
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, 'scripts/maps/cache')
C = (31.2428, 121.4850)
def tile_xy(lat, lon, z=14):
    n = 2 ** z; return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
def tile_ll(x, y, z=14):
    n = 2 ** z; return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180
def dist(a, b):
    k = math.cos(math.radians(a[0])); return math.hypot((a[1] - b[1]) * 111320 * k, (a[0] - b[0]) * 110540)
pois = []
tiles = {(int(tile_xy(C[0] + dy, C[1] + dx)[0]), int(tile_xy(C[0] + dy, C[1] + dx)[1])) for dy in (-0.005, 0, 0.005) for dx in (-0.006, 0, 0.006)}
for X, Y in tiles:
    p = os.path.join(CACHE, f't14_{X}_{Y}.pbf')
    if not os.path.exists(p):
        subprocess.run(['curl', '-s', '--compressed', '--max-time', '45', f'https://tiles.openfreemap.org/planet/20261122_124456_pt/14/{X}/{Y}.pbf', '-o', p])
    raw = open(p, 'rb').read()
    if raw[:2] == b'\x1f\x8b': raw = gzip.decompress(raw)
    layer = mvt.decode(raw).get('poi')
    if not layer: continue
    for f in layer['features']:
        if f['geometry']['type'] != 'Point': continue
        cls = f['properties'].get('class')
        if cls not in ('cafe', 'restaurant', 'bakery', 'shop', 'bar', 'fast_food', 'ice_cream', 'grocery', 'clothing_store', 'library', 'art_gallery'): continue
        c = f['geometry']['coordinates']; ll = tile_ll(X + c[0] / layer['extent'], Y + 1 - c[1] / layer['extent'])
        if dist(ll, C) < 430: pois.append((ll, cls))
pois.sort(key=lambda p: dist(p[0], C))
shops = []
for ll, cls in pois:                                  # 彼此至少隔 70 米，取 14 家
    if all(dist(ll, s) > 70 for s, _ in shops): shops.append((ll, cls))
    if len(shops) == 14: break
def geocode(q):
    p = os.path.join(CACHE, 'geo_modes_' + urllib.parse.quote(q, safe='') + '.json')
    if not os.path.exists(p):
        url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode({'q': q, 'format': 'jsonv2', 'limit': 1, 'viewbox': f'{C[1]-0.02},{C[0]+0.02},{C[1]+0.02},{C[0]-0.02}', 'bounded': 1, 'accept-language': 'zh'})
        subprocess.run(['curl', '-s', '--max-time', '40', '-A', 'chein-site-routes/0.1 (website; chein.ink)', url, '-o', p]); time.sleep(1.2)
    try: d = json.load(open(p)); return [round(float(d[0]['lon']), 6), round(float(d[0]['lat']), 6)] if d else None
    except Exception: return None
LM = [('上海邮政大楼', 'General Post Office', '上海邮政博物馆'), ('外白渡桥', 'Waibaidu Bridge', '外白渡桥'), ('上海大厦', 'Broadway Mansions', '上海大厦'), ('外滩源', 'Waitanyuan', '外滩源'), ('和平饭店', 'Peace Hotel', '和平饭店')]
landmarks = []
for zh, en, q in LM:
    g = geocode(q)
    if g: landmarks.append({'zh': zh, 'en': en, 'lngLat': g})
os.makedirs(os.path.join(ROOT, 'src/modes'), exist_ok=True)
json.dump({'center': [C[1], C[0]], 'shops': [[round(ll[1], 6), round(ll[0], 6)] for ll, _ in shops], 'landmarks': landmarks}, open(os.path.join(ROOT, 'src/modes/demo.json'), 'w'), ensure_ascii=False)
print('shops', len(shops), 'of', len(pois), 'landmarks', [(l['zh'], l['lngLat']) for l in landmarks])
