#!/usr/bin/env python3
"""把一块真实城区变成网页能直接建模的数据：每栋楼的轮廓和高度、路、水、绿地、一条真实路线。
用法：python build-mesh.py <cache_dir> <out.json> [city] [中心纬度 中心经度 半径米]
单位：米，原点在中心，x 向东、y 向北。数据来源同 fetch.py（OpenStreetMap，ODbL）。"""
import json, math, os, random, sys
cache, out = sys.argv[1], sys.argv[2]
city = sys.argv[3] if len(sys.argv) > 3 else 'shanghai'
clat, clon, R = (float(sys.argv[4]), float(sys.argv[5]), float(sys.argv[6])) if len(sys.argv) > 6 else (31.2400, 121.4900, 1500.0)
v = json.load(open(os.path.join(cache, city, 'vector.json')))
meta = json.load(open(os.path.join(cache, city, 'meta.json')))
kx = 111320 * math.cos(math.radians(clat)); ky = 111320
xy = lambda p: ((p['lon'] - clon) * kx, (p['lat'] - clat) * ky)
rnd = random.Random(5)
def area(pts): return sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts))) / 2
def flat(pts): return [round(c, 1) for p in pts for c in p]
def simp(pts, tol):
    o = [pts[0]]
    for p in pts[1:]:
        if math.hypot(p[0] - o[-1][0], p[1] - o[-1][1]) >= tol: o.append(p)
    return o
def inside(pts, pad=0): return any(abs(p[0]) < R + pad and abs(p[1]) < R + pad for p in pts)

B = []
for e in v['buildings']:
    for m in e.get('members', []):
        if m.get('role') != 'outer': continue
        pts = simp([xy(p) for p in m['geometry']], 1.5)
        if len(pts) > 1 and pts[0] == pts[-1]: pts = pts[:-1]
        if len(pts) < 3 or not inside(pts): continue
        a = area(pts)
        if abs(a) < 45: continue
        if a < 0: pts = pts[::-1]                       # 统一成逆时针
        h = float(e.get('tags', {}).get('h') or 0)
        if h <= 6:
            r1, r2 = rnd.random(), rnd.random()
            h = 9 + r1 * 20
            if 500 < abs(a) < 3500 and r2 > 0.82: h = 50 + r1 * 100
            elif abs(a) > 6000: h = 12 + r1 * 12
        # 数据里有时把整片裙房标成塔楼的高度：占地越大，允许的高度越低
        if abs(a) > 9000: h = min(h, 36)
        elif abs(a) > 5000: h = min(h, 70)
        elif abs(a) > 3000: h = min(h, 190)
        B.append([round(h, 1), flat(pts)])
W = {'motorway': 16, 'trunk': 16, 'primary': 15, 'secondary': 12, 'tertiary': 9, 'residential': 6, 'unclassified': 6, 'living_street': 5, 'pedestrian': 7}
Rd = []
for e in v['roads']:
    h = e.get('tags', {}).get('highway', '').replace('_link', '')
    if h not in W: continue
    pts = simp([xy(p) for p in e['geometry']], 4)
    if len(pts) > 1 and inside(pts): Rd.append([W[h], flat(pts)])
Wa, G = [], []
for e in v['land']:
    t = e.get('tags', {})
    if e['type'] != 'relation': continue
    for m in e.get('members', []):
        if m.get('role') != 'outer': continue
        pts = simp([xy(p) for p in m['geometry']], 6)
        if len(pts) > 1 and pts[0] == pts[-1]: pts = pts[:-1]
        if len(pts) < 3 or not inside(pts, 400): continue
        if area(pts) < 0: pts = pts[::-1]
        (Wa if t.get('natural') == 'water' else G).append(flat(pts))
half = meta['half']; ox = (clon - meta['lon']) * kx; oy = (clat - meta['lat']) * ky
mp = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'public/assets/maps', city, 'meta.json')
route = [[round((u - 0.5) * 2 * half - ox, 1), round((0.5 - w) * 2 * half - oy, 1)] for u, w in json.load(open(mp))['route']] if os.path.exists(mp) else []
json.dump({'r': R, 'b': B, 'rd': Rd, 'w': Wa, 'g': G, 'route': route}, open(out, 'w'), separators=(',', ':'))
print(len(B), 'buildings', len(Rd), 'roads', len(Wa), 'water', len(G), 'green', os.path.getsize(out) // 1024, 'KB; tallest', max(b[0] for b in B), 'm; with real height', sum(1 for e in v['buildings'] if float(e.get('tags', {}).get('h') or 0) > 6), '/', len(v['buildings']))
