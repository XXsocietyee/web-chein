#!/usr/bin/env python3
"""第二步：把 fetch.py 下载的真实地图数据画成网页用的黑白地图。
每座城市输出到 public/assets/maps/<city>/：
  plan.webp     平面图：黑白，建筑轮廓 + 道路 + 水体，没有路名
  earth.webp    实景图：彩色卫星影像打底，叠上清楚的路、水、绿地、屋顶和楼的影子
  height.png    实景图的起伏：R 地形高度（每级 2 米）/ G 楼高（米）
  （plan 和 earth 各有一张 -2k 的小图给手机）
  data.webp     效果用：R 道路 / G 建筑 / B 水
  blocks.png    效果用：街区（R 被占领的先后 / G 哪一队 / B 是否有效）
  meta.json     真实道路上的一条路线、店铺点、连线等
用法：python render.py <cache_dir> <out_dir> [city ...]   （需要 numpy、scipy、Pillow）
"""
import glob, heapq, json, math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps
from scipy import ndimage

N = 4096          # 成品边长
SS = 2            # 画的时候放大几倍，再缩回来，线条才平滑

STOPS = {  # 每座城市一条沿真实道路的路线（纬度, 经度）
    'shanghai': [(31.2289, 121.4598), (31.2302, 121.4630), (31.2335, 121.4725), (31.2365, 121.4800), (31.2397, 121.4905)],   # 静安别墅 → 张园 → 人民广场 → 南京路 → 外滩
    'hangzhou': [(30.2390, 120.1640), (30.2452, 120.1655), (30.2545, 120.1610), (30.2590, 120.1510), (30.2520, 120.1420)],   # 吴山 → 河坊街 → 湖滨 → 断桥 → 孤山
    'xian': [(34.2610, 108.9423), (34.2630, 108.9385), (34.2515, 108.9470), (34.2530, 108.9530), (34.2625, 108.9690)],       # 钟楼 → 鼓楼 → 南门 → 碑林 → 东门
    'nyc': [(40.7536, -73.9832), (40.7580, -73.9855), (40.7587, -73.9787), (40.7681, -73.9819), (40.7740, -73.9708)],        # 布莱恩特公园 → 时代广场 → 洛克菲勒中心 → 哥伦布圆环 → 中央公园
}
ROAD_CLASS = {  # 类别: (线宽@N, 亮度, 寻路代价系数)
    'motorway': (7, 215, 1.6), 'trunk': (7, 215, 1.2), 'primary': (6.5, 210, 1.0), 'secondary': (5, 185, 1.0), 'tertiary': (4, 160, 1.05),
    'motorway_link': (4, 170, 1.8), 'trunk_link': (4, 170, 1.5), 'primary_link': (4, 170, 1.2), 'secondary_link': (3, 150, 1.2), 'tertiary_link': (3, 140, 1.2),
    'unclassified': (2.6, 125, 1.2), 'residential': (2.6, 125, 1.25), 'living_street': (2.2, 110, 1.3), 'pedestrian': (2.6, 135, 1.0),
    'service': (1.4, 80, 2.2), 'footway': (1.0, 62, 1.8), 'path': (1.0, 58, 2.0), 'steps': (1.0, 58, 2.5), 'cycleway': (1.0, 60, 2.0), 'track': (1.2, 62, 2.2),
}
MAJOR = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'pedestrian'}

_vec = {}
def load(cache, city, prefix):
    if city not in _vec: _vec[city] = json.load(open(os.path.join(cache, city, 'vector.json')))
    return _vec[city][prefix]

class Proj:
    def __init__(self, meta):
        self.s, self.w, self.n, self.e = meta['bbox']
    def xy(self, lat, lon):   # 0…1，左上角为原点
        return (lon - self.w) / (self.e - self.w), (self.n - lat) / (self.n - self.s)
    def px(self, geom, size):
        return [((p['lon'] - self.w) / (self.e - self.w) * size, (self.n - p['lat']) / (self.n - self.s) * size) for p in geom]

def rings(el):
    """一个面要素的外环和内环。"""
    if el['type'] == 'way':
        return ([el['geometry']] if 'geometry' in el and len(el['geometry']) > 2 else []), []
    outer, inner = [], []
    for m in el.get('members', []):
        if m.get('type') == 'way' and len(m.get('geometry') or []) > 1:
            (inner if m.get('role') == 'inner' else outer).append(m['geometry'])
    return stitch(outer), stitch(inner)

def stitch(parts):
    """多边形关系的成员是一段一段的，把首尾相接的拼成环。"""
    parts = [list(p) for p in parts]; out = []
    key = lambda p: (round(p['lat'], 7), round(p['lon'], 7))
    while parts:
        cur = parts.pop()
        changed = True
        while key(cur[0]) != key(cur[-1]) and changed:
            changed = False
            for i, p in enumerate(parts):
                if key(p[0]) == key(cur[-1]): cur += p[1:]; parts.pop(i); changed = True; break
                if key(p[-1]) == key(cur[-1]): cur += p[-2::-1]; parts.pop(i); changed = True; break
        if len(cur) > 2: out.append(cur)
    return out

def fill(draw, proj, el, size, value, hole):
    o, i = rings(el)
    for r in o: draw.polygon(proj.px(r, size), fill=value)
    for r in i: draw.polygon(proj.px(r, size), fill=hole)

def down(img, size=N):
    return img.resize((size, size), Image.LANCZOS)

def save(img, out, name):
    img.save(os.path.join(out, name + '.webp'), quality=72, method=6)
    down(img, N // 2).save(os.path.join(out, name + '-2k.webp'), quality=76, method=6)

def graticule(draw, size, step_px, value):
    k = size / N
    y = step_px / 2
    while y < size:
        x = step_px / 2
        while x < size:
            draw.line([(x - 9 * k, y), (x + 9 * k, y)], fill=value, width=max(1, round(k)))
            draw.line([(x, y - 9 * k), (x, y + 9 * k)], fill=value, width=max(1, round(k)))
            x += step_px
        y += step_px

def render(cache, out_root, city):
    meta = json.load(open(os.path.join(cache, city, 'meta.json')))
    proj = Proj(meta)
    out = os.path.join(out_root, city); os.makedirs(out, exist_ok=True)
    roads = [e for e in load(cache, city, 'roads') if e.get('geometry')]
    land = load(cache, city, 'land')
    buildings = load(cache, city, 'buildings')
    pois = [e for e in load(cache, city, 'pois') if 'lat' in e]
    S = N * SS
    water_el = [e for e in land if e.get('tags', {}).get('natural') == 'water' or e.get('tags', {}).get('waterway') == 'riverbank']
    river_el = [e for e in land if e['type'] == 'way' and e.get('tags', {}).get('waterway') in ('river', 'canal', 'stream')]
    green_el = [e for e in land if e.get('tags', {}).get('leisure') or e.get('tags', {}).get('landuse') or e.get('tags', {}).get('natural') == 'wood']
    hw = lambda e: e.get('tags', {}).get('highway')
    print(city, len(roads), 'roads', len(buildings), 'buildings', len(water_el), 'water', len(pois), 'pois', flush=True)

    def mask(draw_fn, size=S):
        im = Image.new('L', (size, size), 0); draw_fn(ImageDraw.Draw(im), size); return im
    def draw_water(d, size, v=255):
        for e in water_el: fill(d, proj, e, size, v, 0)
        for e in river_el:
            w = {'river': 26, 'canal': 12, 'stream': 5}[e['tags']['waterway']] * size / N
            d.line(proj.px(e['geometry'], size), fill=v, width=max(1, round(w)), joint='curve')
    def draw_buildings(d, size, v=255):
        for e in buildings: fill(d, proj, e, size, v, 0)
    def draw_roads(d, size, classes=None, scale=1.0, value=None):
        order = sorted((e for e in roads if hw(e) in ROAD_CLASS and (classes is None or hw(e) in classes)), key=lambda e: ROAD_CLASS[hw(e)][1])
        for e in order:
            w, v, _ = ROAD_CLASS[hw(e)]
            d.line(proj.px(e['geometry'], size), fill=value or v, width=max(1, round(w * scale * size / N)), joint='curve')
    def draw_rail(d, size, v):
        for e in roads:
            if 'railway' in e.get('tags', {}) and e['tags'].get('tunnel') != 'yes':
                d.line(proj.px(e['geometry'], size), fill=v, width=max(1, round(1.6 * size / N)))

    water = mask(draw_water); bld = mask(draw_buildings)
    water_a = np.asarray(water, dtype=np.float32) / 255
    shore = np.asarray(water.filter(ImageFilter.FIND_EDGES).filter(ImageFilter.MaxFilter(3)), dtype=np.float32) / 255
    bld_a = np.asarray(bld, dtype=np.float32) / 255
    bld_edge = np.asarray(bld.filter(ImageFilter.FIND_EDGES), dtype=np.float32) / 255

    # ── 平面图 ──
    base = Image.new('L', (S, S), 11); d = ImageDraw.Draw(base)
    for e in green_el: fill(d, proj, e, S, 19, 11)
    a = np.asarray(base, dtype=np.float32)
    a = a * (1 - water_a) + 27 * water_a
    a = np.maximum(a, shore * 84)
    minor = mask(lambda dd, s: draw_roads(dd, s, set(ROAD_CLASS) - MAJOR))
    a = np.maximum(a, np.asarray(minor, dtype=np.float32) * (1 - water_a * 0.6))
    a = a * (1 - bld_a) + 44 * bld_a
    a = np.maximum(a, bld_edge * 104)
    major = mask(lambda dd, s: draw_roads(dd, s, MAJOR))
    a = np.maximum(a, np.asarray(major, dtype=np.float32))
    rail = mask(lambda dd, s: draw_rail(dd, s, 120))
    dash = (np.indices((S, S)).sum(axis=0) // (10 * SS)) % 2
    a = np.maximum(a, np.asarray(rail, dtype=np.float32) * dash)
    plan = down(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))
    save(plan, out, 'plan')

    # ── 实景图：彩色影像 + 矢量细节 + 影子 ──
    rnd = random.Random(11)
    sharp = os.path.isdir(os.path.join(cache, city, 'img'))          # 有高清航拍：不模糊、不改色，也不往上面画路和屋顶
    sat = read_sat(cache, city, meta).resize((N, N), Image.LANCZOS)
    if not sharp: sat = sat.filter(ImageFilter.GaussianBlur(1.2))
    else: sat = sat.filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
    sat = ImageOps.autocontrast(sat, cutoff=0.5)
    c = np.asarray(sat, dtype=np.float32) / 255
    grey = c.mean(axis=2, keepdims=True)
    if not sharp:
        # 云：很亮的大片。换成周围城区的平均色，免得地图上一块白
        cloud = ndimage.gaussian_filter((grey[..., 0] > 0.8).astype(np.float32), 14)
        cloud = np.clip(cloud * 2.2, 0, 1)[..., None]
        c = c * (1 - cloud) + np.array([0.42, 0.41, 0.39], np.float32) * cloud
        grey = c.mean(axis=2, keepdims=True)
        # 城区的颜色收到接近中性的暖灰（原始影像里屋顶偏粉偏紫）；绿地和水另外上色
        c = grey + (c - grey) * 0.5
        c[..., 1] = np.maximum(c[..., 1], (c[..., 0] + c[..., 2]) * 0.5 * 0.985)      # 去掉偏粉偏紫：绿色通道不低于红蓝的平均
        c = c * np.array([1.04, 1.0, 0.93], np.float32)
        c = np.clip((c - 0.5) * 1.15 + 0.56, 0, 1)
        c = np.minimum(c, 0.74 + (c - 0.74) * 0.3)
    else:
        c = np.clip((c - 0.5) * 1.06 + 0.5, 0, 1)
    wN = (np.asarray(down(water), dtype=np.float32) / 255)[..., None]
    gN = (np.asarray(down(mask(lambda dd, s: [fill(dd, proj, e, s, 255, 0) for e in green_el])), dtype=np.float32) / 255)[..., None]
    bN = (np.asarray(down(bld), dtype=np.float32) / 255)[..., None]
    eN = (np.asarray(down(Image.fromarray((bld_edge * 255).astype(np.uint8))), dtype=np.float32) / 255)[..., None]
    mjN = (np.asarray(down(major), dtype=np.float32) / 255)[..., None]
    mnN = (np.asarray(down(minor), dtype=np.float32) / 255)[..., None]
    ripple = ndimage.gaussian_filter(np.random.RandomState(3).rand(N, N).astype(np.float32), 6)[..., None]
    if not sharp:
        c = c * (1 - gN * 0.62) + (np.array([0.20, 0.31, 0.17], np.float32) * (0.75 + grey * 0.9)) * (gN * 0.62)   # 绿地
        c = c * (1 - wN * 0.82) + (np.array([0.10, 0.20, 0.25], np.float32) + (ripple - 0.5) * 0.25) * (wN * 0.82)   # 水
        c = c * (1 - mnN * 0.6) + np.array([0.46, 0.46, 0.45], np.float32) * (mnN * 0.6)                  # 小路
        c = c * (1 - mjN * 0.92) + np.array([0.30, 0.30, 0.31], np.float32) * (mjN * 0.92)                # 大路：清楚的沥青色
        ctr = np.asarray(down(mask(lambda dd, s: draw_roads(dd, s, {'primary', 'secondary', 'trunk', 'tertiary'}, 0.12, 255))), dtype=np.float32)[..., None] / 255
        c = c * (1 - ctr * 0.7) + 0.82 * ctr * 0.7                                                         # 主路中线
    # 楼：每栋一个高度。数据里有真实高度就用，没有就按占地大小给一个合理的高度
    hmap = Image.new('L', (N // 2, N // 2), 0); hd = ImageDraw.Draw(hmap)
    roofimg = Image.new('RGB', (S, S), (0, 0, 0)); rdr = ImageDraw.Draw(roofimg)
    ROOFS = [(150, 148, 142), (128, 126, 122), (176, 170, 158), (112, 110, 108), (160, 120, 100), (138, 96, 82), (120, 132, 140), (190, 186, 176), (98, 104, 110)]
    for e in buildings:
        o, i = rings(e)
        if not o: continue
        h = float(e.get('tags', {}).get('h') or 0)
        if h <= 6:
            pts = proj.px(o[0], 6000.0)                               # 米
            area = abs(sum(pts[k][0] * pts[(k + 1) % len(pts)][1] - pts[(k + 1) % len(pts)][0] * pts[k][1] for k in range(len(pts)))) / 2
            r1, r2 = rnd.random(), rnd.random()
            h = 9 + r1 * 22
            if 500 < area < 3500 and r2 > 0.8: h = 55 + r1 * 110       # 少数塔楼
            elif area > 6000: h = 12 + r1 * 14                         # 大裙房、厂房偏矮
        for r in o: hd.polygon(proj.px(r, N // 2), fill=int(min(255, h)))
        if not sharp:
            base = ROOFS[rnd.randrange(len(ROOFS))]; kk = 0.85 + rnd.random() * 0.3
            tone = tuple(int(min(255, v * kk)) for v in ((205, 208, 212) if h > 60 else base))      # 高楼的屋顶偏浅灰
            for r in o: rdr.polygon(proj.px(r, S), fill=tone)
            for r in i: rdr.polygon(proj.px(r, S), fill=(0, 0, 0))
        for r in i: hd.polygon(proj.px(r, N // 2), fill=0)
    hb = np.asarray(hmap, dtype=np.float32)
    # 影子：太阳在西北，影子朝东南落
    shadow = np.zeros_like(hb)
    mpp = 6000.0 / (N // 2)
    for k in range(1, 26):
        shifted = np.roll(np.roll(hb, k, axis=0), k, axis=1)
        shadow = np.maximum(shadow, (shifted > k * mpp * 1.7).astype(np.float32))
    shadow = ndimage.gaussian_filter(shadow * (hb < 1), 1.2)
    shN = np.asarray(Image.fromarray((shadow * 255).astype(np.uint8)).resize((N, N), Image.BILINEAR), dtype=np.float32)[..., None] / 255
    if not sharp:
        roof = np.asarray(down(roofimg), dtype=np.float32) / 255
        roof = roof * (0.8 + 0.25 * grey)                              # 保留一点影像里的明暗，不至于像纯色块
        c = c * (1 - bN) + roof * bN
        c = c * (1 - 0.55 * shN * (1 - bN))                            # 楼落在地上的影子
        c = c * (1 - 0.6 * eN)                                         # 屋檐一圈深色的线
    earth = Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8))
    earth.save(os.path.join(out, 'earth.webp'), quality=84 if sharp else 74, method=6)
    earth.resize((N // 2, N // 2), Image.LANCZOS).save(os.path.join(out, 'earth-2k.webp'), quality=74, method=6)
    # 起伏：地形（山）+ 楼高
    dem = read_dem(cache, city, meta)
    dem = ndimage.gaussian_filter(dem, 1.5)
    demH = ndimage.zoom(dem, (N // 2) / dem.shape[0], order=3)[:N // 2, :N // 2]
    if demH.shape != (N // 2, N // 2):
        demH = np.pad(demH, ((0, N // 2 - demH.shape[0]), (0, N // 2 - demH.shape[1])), mode='edge')
    relief = float(np.percentile(demH, 99.5) - np.percentile(demH, 1))
    terr = np.clip((demH - np.percentile(demH, 1)) / 2.0, 0, 255) if relief > 25 else np.zeros_like(demH)   # 平原城市的高程只有噪声，不要
    Image.merge('RGB', (Image.fromarray(terr.astype(np.uint8)), Image.fromarray(hb.astype(np.uint8)), Image.new('L', (N // 2, N // 2), 0))).save(os.path.join(out, 'height.png'), optimize=True)

    # ── 效果用的数据图 ──
    D = N // 2
    r = down(mask(lambda dd, s: draw_roads(dd, s, MAJOR, 1.0, 255)), D)
    Image.merge('RGB', (r, down(bld, D), down(water, D))).save(os.path.join(out, 'data.webp'), quality=84, method=6)

    # ── 街区：道路和水把城市切成一块一块 ──
    B = 1024
    barrier = np.asarray(mask(lambda dd, s: draw_roads(dd, s, MAJOR, 1.3, 255), B), dtype=np.uint8) > 80
    barrier |= np.asarray(mask(draw_water, B)) > 80
    lab, n = ndimage.label(~barrier)
    sizes = ndimage.sum(np.ones_like(lab), lab, index=np.arange(1, n + 1))
    cents = ndimage.center_of_mass(np.ones_like(lab), lab, index=np.arange(1, n + 1))
    rnd = random.Random(7)
    route, stops = find_route(roads, proj, STOPS[city])
    bases = [route[len(route) // 5], route[-len(route) // 5]]
    tval = np.zeros(n + 1, np.float32); team = np.zeros(n + 1, np.uint8); ok = np.zeros(n + 1, np.uint8)
    for i in range(n):
        if sizes[i] < 40 or sizes[i] > B * B * 0.03: continue
        cy, cx = cents[i][0] / B, cents[i][1] / B
        ta = math.hypot(cx - bases[0][0], cy - bases[0][1]) / 0.42 + rnd.random() * 0.14
        tb = math.hypot(cx - bases[1][0], cy - bases[1][1]) / 0.42 + rnd.random() * 0.14
        tval[i + 1] = min(1.0, min(ta, tb)); team[i + 1] = 0 if ta <= tb else 255; ok[i + 1] = 255
    Image.merge('RGB', (Image.fromarray((tval[lab] * 255).astype(np.uint8)), Image.fromarray(team[lab]), Image.fromarray(ok[lab]))).save(os.path.join(out, 'blocks.png'), optimize=True)

    # ── 点和线 ──
    cells, pts = set(), []
    rnd.shuffle(pois)
    for p in pois:
        x, y = proj.xy(p['lat'], p['lon'])
        c = (int(x * 22), int(y * 22))
        if 0.03 < x < 0.97 and 0.03 < y < 0.97 and c not in cells:
            cells.add(c); pts.append([round(x, 4), round(y, 4)])
    pts = pts[:48]
    links = set()
    for i, p in enumerate(pts[:30]):
        near = sorted(range(len(pts[:30])), key=lambda j: (pts[j][0] - p[0]) ** 2 + (pts[j][1] - p[1]) ** 2)[1:3]
        for j in near: links.add((min(i, j), max(i, j)))
    json.dump({
        'city': city, 'half_m': meta['half'], 'route': route, 'stops': stops, 'pois': pts, 'links': sorted(links)[:40],
        'bases': bases, 'portals': [route[len(route) // 6], route[len(route) // 2], route[-len(route) // 6]],
    }, open(os.path.join(out, 'meta.json'), 'w'), separators=(',', ':'))
    print('  done', city, [os.path.getsize(os.path.join(out, f)) // 1024 for f in ('plan.webp', 'earth.webp', 'height.png', 'data.webp', 'blocks.png')], 'KB; route pts', len(route), flush=True)

def tile_xy(lat, lon, z):
    n = 2 ** z
    return (lon + 180.0) / 360.0 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n

def mosaic(cache, city, meta, sub, z, ext):
    s, w, n, e = meta['bbox']
    x0, y1 = tile_xy(s, w, z); x1, y0 = tile_xy(n, e, z)
    X0, Y0 = int(x0), int(y0)
    im = Image.new('RGB', ((int(x1) - X0 + 1) * 256, (int(y1) - Y0 + 1) * 256))
    for x in range(X0, int(x1) + 1):
        for y in range(Y0, int(y1) + 1):
            im.paste(Image.open(os.path.join(cache, city, sub, f'{z}_{x}_{y}.{ext}')).convert('RGB'), ((x - X0) * 256, (y - Y0) * 256))
    return im.crop((round((x0 - X0) * 256), round((y0 - Y0) * 256), round((x1 - X0) * 256), round((y1 - Y0) * 256)))

def read_dem(cache, city, meta):
    a = np.asarray(mosaic(cache, city, meta, 'dem', 13, 'png'), dtype=np.float32)
    h = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    side = min(h.shape)
    return h[:side, :side]

def read_sat(cache, city, meta):
    if os.path.isdir(os.path.join(cache, city, 'img')): return mosaic(cache, city, meta, 'img', 16, 'jpg')   # 高清航拍
    return mosaic(cache, city, meta, 's2', 14, 'jpg')

def find_route(roads, proj, stops_ll):
    """在真实路网上，依次走过几个点的最短路；返回 0…1 坐标的折线，和每个点落在折线上的位置。"""
    key = lambda p: (round(p['lat'], 5), round(p['lon'], 5))   # 约 1 米：相邻瓦片里同一个路口对得上
    g = {}
    kx = math.cos(math.radians(stops_ll[0][0]))
    dist = lambda a, b: math.hypot((a[0] - b[0]), (a[1] - b[1]) * kx) * 111320
    for e in roads:
        h = e.get('tags', {}).get('highway')
        if h not in ROAD_CLASS or h in ('motorway', 'motorway_link', 'trunk_link'): continue
        cost = ROAD_CLASS[h][2]
        geom = e['geometry']
        for a, b in zip(geom, geom[1:]):
            ka, kb = key(a), key(b)
            d = dist(ka, kb) * cost
            g.setdefault(ka, []).append((kb, d)); g.setdefault(kb, []).append((ka, d))
    # 只在最大的一片连通路网里找路（零碎的小段会让起点落在“孤岛”上）
    comp, best_comp = {}, []
    for start in g:
        if start in comp: continue
        stack, members = [start], []
        comp[start] = start
        while stack:
            u = stack.pop(); members.append(u)
            for v, _ in g[u]:
                if v not in comp: comp[v] = start; stack.append(v)
        if len(members) > len(best_comp): best_comp = members
    nodes = best_comp
    snap = lambda ll: min(nodes, key=lambda k: dist(k, ll))
    path = []
    marks = [0]
    pts = [snap(s) for s in stops_ll]
    for a, b in zip(pts, pts[1:]):
        prev, best, pq = {}, {a: 0.0}, [(0.0, a)]
        while pq:
            d, u = heapq.heappop(pq)
            if u == b: break
            if d > best.get(u, 1e18): continue
            for v, w in g[u]:
                nd = d + w
                if nd < best.get(v, 1e18): best[v] = nd; prev[v] = u; heapq.heappush(pq, (nd, v))
        seg = [b]
        while seg[-1] != a and seg[-1] in prev: seg.append(prev[seg[-1]])
        seg.reverse()
        path += seg if not path else seg[1:]
        marks.append(len(path) - 1)
    # 抽稀到 40 个点以内，但几个站点保留
    keep = set(marks)
    def rdp(i, j, tol):
        if j <= i + 1: return
        ax, ay = path[i]; bx, by = path[j]
        far, fi = 0, None
        for k in range(i + 1, j):
            px, py = path[k]
            den = math.hypot(bx - ax, (by - ay) * kx) or 1e-12
            dd = abs((bx - ax) * (ay - py) * kx - (ax - px) * (by - ay) * kx) / den * 111320
            if dd > far: far, fi = dd, k
        if far > tol: keep.add(fi); rdp(i, fi, tol); rdp(fi, j, tol)
    tol = 8
    while True:
        keep = set(marks)
        for i, j in zip(marks, marks[1:]): rdp(i, j, tol)
        if len(keep) <= 40: break
        tol *= 1.4
    idx = sorted(keep)
    line = [[round(v, 4) for v in proj.xy(*path[i])] for i in idx]
    return line, [idx.index(m) for m in marks]

if __name__ == '__main__':
    cache, out_root = sys.argv[1], sys.argv[2]
    for c in (sys.argv[3:] or STOPS):
        render(cache, out_root, c)
