#!/usr/bin/env python3
"""把纽约市官方的 3D 建筑模型（NYC Department of City Planning “NYC 3D Model by Community District”，
公开数据）转成网页用的紧凑网格。和“把轮廓往上一拉”的盒子不同，这份模型有真实的退台、裙房、坡顶和塔尖。
下载：https://s-media.nyc.gov/agencies/dcp/assets/files/zip/data-tools/bytes/nyc-3d-model/nyc_3dmodel_mn05.zip （曼哈顿第 5 社区 = 中城）
用法：python build-nyc-official.py <NYC_3DModel_MN05.3dm> <out.bin> <osm-mesh.json>      需要：pip install rhino3dm pyproj numpy pillow
输出：out.bin = [4 字节头长][JSON 头][Int16 顶点 xyz（分米，y 朝上，z = -北）][Uint16 楼号][Uint32 索引]；
      并把 osm-mesh.json 里落在官方模型范围内的楼删掉（那些位置由官方模型来画）。"""
import json, math, struct, sys
import numpy as np, rhino3dm, pyproj
from PIL import Image, ImageDraw
src, out, osm = sys.argv[1], sys.argv[2], sys.argv[3]
CLAT, CLON, R = 40.7549, -73.9840, 1500.0          # 和 build-mesh.py 生成 nyc-midtown.json 时用的一样
kx, ky = 111320 * math.cos(math.radians(CLAT)), 111320
tr = pyproj.Transformer.from_crs(2263, 4326, always_xy=True)   # 纽约州平面坐标（英尺）→ 经纬度
def local(xs, ys):
    lon, lat = tr.transform(xs, ys)
    return (np.asarray(lon) - CLON) * kx, (np.asarray(lat) - CLAT) * ky

m = rhino3dm.File3dm.Read(src)
MT = rhino3dm.MeshType.Any
def mesh_of(o):
    g = o.Geometry; V = []; F = []
    for f in g.Faces:
        ms = f.GetMesh(MT)
        if ms is None: continue
        base = len(V)
        V += [(p.X, p.Y, p.Z) for p in ms.Vertices]
        for q in ms.Faces:
            F.append((base + q[0], base + q[1], base + q[2]))
            if q[2] != q[3]: F.append((base + q[0], base + q[2], base + q[3]))
    return np.array(V, np.float64).reshape(-1, 3), F

foot, parts = [], []
for o in m.Objects:
    L = o.Attributes.LayerIndex
    if L == 3:
        V, F = mesh_of(o)
        if len(V): foot.append(V)
    elif L in (4, 5):
        V, F = mesh_of(o)
        if len(V) and F: parts.append((L, V, F))
print(len(foot), 'footprints', len(parts), 'surfaces')

# 楼号：把每栋楼的占地画到一张 1 米一格的图上，墙和屋顶落在哪栋的占地里就归哪栋
G = int(R * 2 + 400); idimg = Image.new('I', (G, G), 0); dr = ImageDraw.Draw(idimg)
gz = {}
def px(x, y): return x + G / 2, G / 2 - y
kept = 0
for i, V in enumerate(foot):
    x, y = local(V[:, 0], V[:, 1])
    if abs(x.mean()) > R + 150 or abs(y.mean()) > R + 150: continue
    # 占地面是一张网格：取它的外包顺序不可靠，直接把每个三角都填上
    o = m  # noqa
    pts = [px(a, b) for a, b in zip(x, y)]
    cx, cy = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
    pts.sort(key=lambda p: math.atan2(p[1] - cy, p[0] - cx))      # 绝大多数占地接近凸形，按角度排一圈足够用来认楼
    if len(pts) >= 3: dr.polygon(pts, fill=i + 1); kept += 1
    gz[i + 1] = float(V[:, 2].min()) * 0.3048
ida = np.asarray(idimg)
print(kept, 'footprints in range')

pos, ids, idx = [], [], []
bh = {}
n = 0
for L, V, F in parts:
    x, y = local(V[:, 0], V[:, 1])
    cx, cy = float(x.mean()), float(y.mean())
    if abs(cx) > R or abs(cy) > R: continue
    bid = 0
    for dx, dy in ((0, 0), (2, 0), (-2, 0), (0, 2), (0, -2), (4, 4), (-4, 4), (4, -4), (-4, -4)):
        u, v = px(cx + dx, cy + dy)
        if 0 <= int(u) < G and 0 <= int(v) < G and ida[int(v), int(u)]:
            bid = int(ida[int(v), int(u)]); break
    ground = gz.get(bid, None)
    z = V[:, 2] * 0.3048
    if ground is None: ground = min(float(z.min()), 12.0)
    h = np.maximum(z - ground, 0.0)
    bh[bid] = max(bh.get(bid, 0.0), float(h.max()))
    base = n
    for a, b, c in zip(x, h, y):
        pos += [int(round(a * 10)), int(round(b * 10)), int(round(-c * 10))]
        ids.append(bid % 65536)
    n += len(x)
    for t in F: idx += [base + t[0], base + t[1], base + t[2]]
P = np.array(pos, np.int16); I = np.array(ids, np.uint16); X = np.array(idx, np.uint32)
heights = {str(k): round(v, 1) for k, v in bh.items()}
head = json.dumps({'verts': n, 'indices': len(X), 'heights': heights, 'source': 'NYC Department of City Planning — NYC 3D Model by Community District (MN05)'}).encode()
head += b' ' * ((4 - len(head) % 4) % 4)
with open(out, 'wb') as f:
    f.write(struct.pack('<I', len(head))); f.write(head); f.write(P.tobytes())
    f.write(I.tobytes()); f.write(b'\x00' * ((4 - (I.nbytes % 4)) % 4)); f.write(X.tobytes())
print('verts', n, 'tris', len(X) // 3, 'tallest', round(max(bh.values()), 1), 'm; file', (4 + len(head) + P.nbytes + I.nbytes + X.nbytes) // 1024, 'KB')

# 官方模型覆盖到的地方，把 OSM 拉出来的盒子楼删掉
occ = np.asarray(Image.fromarray((ida > 0).astype(np.uint8) * 255).resize((G // 4, G // 4)).filter(__import__('PIL.ImageFilter', fromlist=['x']).MaxFilter(7))) > 0
d = json.load(open(osm)); keep = []
for h, flat in d['b']:
    cx = sum(flat[0::2]) / (len(flat) / 2); cy = sum(flat[1::2]) / (len(flat) / 2)
    u, v = px(cx, cy)
    if 0 <= int(u / 4) < occ.shape[1] and 0 <= int(v / 4) < occ.shape[0] and occ[int(v / 4), int(u / 4)]: continue
    keep.append([h, flat])
print('OSM buildings', len(d['b']), '→', len(keep))
d['b'] = keep
json.dump(d, open(osm, 'w'), separators=(',', ':'))
