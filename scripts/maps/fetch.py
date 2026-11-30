#!/usr/bin/env python3
"""第一步：把一座城市的一块真实地图数据下载到本地缓存。
数据来源（都允许商用，需署名，见 public/assets/maps/SOURCES.md）：
  · 道路 / 建筑 / 水体 / 绿地 / 店铺点：OpenStreetMap（ODbL），取自 OpenFreeMap 的矢量瓦片（OpenMapTiles 格式）
  · 高程：Mapzen Terrain Tiles（AWS 公共数据集，SRTM 等）
  · 卫星影像：Sentinel-2 cloudless 2016，EOX（CC BY 4.0）
用法：python fetch.py <cache_dir> [city ...]      需要：pip install mapbox-vector-tile
"""
import gzip, json, math, os, sys, time, urllib.request
import mapbox_vector_tile

CITIES = {
    # 名字: (中心纬度, 中心经度, 半边长米)
    'shanghai': (31.2345, 121.4745, 3000),   # 静安 — 人民广场 — 外滩
    'hangzhou': (30.2420, 120.1500, 3000),   # 西湖、吴山与老城
    'xian': (34.2610, 108.9460, 3000),       # 城墙以内
    'nyc': (40.7527, -73.9850, 3000),        # 曼哈顿中城：时代广场、帝国大厦、中央公园南端。美国有公开的高清航拍，所以这一张最清楚
}
UA = {'User-Agent': 'chein-site-map-builder/1.0 (static map for chein.ink)', 'Accept-Encoding': 'gzip'}
Z = 14

def bbox(lat, lon, half):
    dlat = half / 111320.0
    dlon = half / (111320.0 * math.cos(math.radians(lat)))
    return lat - dlat, lon - dlon, lat + dlat, lon + dlon

def get(url, tries=5):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90) as r:
                raw = r.read()
                return gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
        except Exception as e:
            print('   retry', i + 1, str(e)[:80], flush=True)
            time.sleep(3 + 4 * i)
    raise RuntimeError('failed ' + url[:90])

def tile_xy(lat, lon, z):
    n = 2 ** z
    return (lon + 180.0) / 360.0 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n

def tile_range(s, w, n, e, z):
    x0, y1 = tile_xy(s, w, z); x1, y0 = tile_xy(n, e, z)
    return [(x, y) for x in range(int(x0), int(x1) + 1) for y in range(int(y0), int(y1) + 1)]

def raster(s, w, n, e, z, url, d, ext):
    os.makedirs(d, exist_ok=True)
    for x, y in tile_range(s, w, n, e, z):
        p = os.path.join(d, f'{z}_{x}_{y}.{ext}')
        if not os.path.exists(p):
            open(p, 'wb').write(get(url.format(z=z, x=x, y=y)))
    print('  ', os.path.basename(d), 'tiles ok', flush=True)

ROAD = {'motorway': 'motorway', 'trunk': 'trunk', 'primary': 'primary', 'secondary': 'secondary', 'tertiary': 'tertiary', 'minor': 'residential', 'service': 'service', 'track': 'track', 'busway': 'service'}

def vector(s, w, n, e, tmpl, out):
    """矢量瓦片 → 和 OSM 一样的要素列表（道路线、建筑面、水面、绿地、店铺点）。"""
    if os.path.exists(out): return
    els = {'roads': [], 'buildings': [], 'land': [], 'pois': []}
    nz = 2 ** Z
    for tx, ty in tile_range(s, w, n, e, Z):
        tile = mapbox_vector_tile.decode(get(tmpl.format(z=Z, x=tx, y=ty)), default_options={'y_coord_down': True})
        def ll(pt, ext):
            X = (tx + pt[0] / ext) / nz; Y = (ty + pt[1] / ext) / nz
            return {'lat': round(math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * Y)))), 7), 'lon': round(X * 360 - 180, 7)}
        def lines(g, ext):
            cs = g['coordinates']
            if g['type'] == 'LineString': cs = [cs]
            elif g['type'] != 'MultiLineString': return []
            return [[ll(p, ext) for p in line] for line in cs if len(line) > 1]
        def polys(g, ext):
            cs = g['coordinates']
            if g['type'] == 'Polygon': cs = [cs]
            elif g['type'] != 'MultiPolygon': return []
            return [[[ll(p, ext) for p in ring] for ring in poly] for poly in cs]
        def area(tags, g, ext):
            for poly in polys(g, ext):
                yield {'type': 'relation', 'tags': tags, 'members': [{'type': 'way', 'role': 'outer' if i == 0 else 'inner', 'geometry': ring} for i, ring in enumerate(poly) if len(ring) > 2]}
        for name, layer in tile.items():
            ext = layer.get('extent', 4096)
            for f in layer['features']:
                p, g = f['properties'], f['geometry']
                if name == 'transportation':
                    cls = p.get('class')
                    if cls in ('rail', 'transit'):
                        tags = {'railway': 'rail'}
                        if p.get('brunnel') == 'tunnel': tags['tunnel'] = 'yes'
                    elif cls == 'path':
                        tags = {'highway': p.get('subclass') if p.get('subclass') in ('pedestrian', 'footway', 'steps', 'cycleway', 'path') else 'footway'}
                    elif cls in ROAD:
                        tags = {'highway': ROAD[cls] + ('_link' if p.get('ramp') and cls in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary') else '')}
                    else: continue
                    for line in lines(g, ext): els['roads'].append({'type': 'way', 'tags': tags, 'geometry': line})
                elif name == 'building':
                    els['buildings'] += list(area({'building': 'yes', 'h': p.get('render_height') or 0}, g, ext))
                elif name == 'water':
                    els['land'] += list(area({'natural': 'water'}, g, ext))
                elif name == 'waterway':
                    for line in lines(g, ext): els['land'].append({'type': 'way', 'tags': {'waterway': p.get('class') if p.get('class') in ('river', 'canal', 'stream') else 'stream'}, 'geometry': line})
                elif name in ('park', 'landcover'):
                    if name == 'landcover' and p.get('class') not in ('grass', 'wood'): continue
                    els['land'] += list(area({'leisure': 'park'}, g, ext))
                elif name == 'poi' and g['type'] == 'Point':
                    if p.get('class') in ('shop', 'grocery', 'clothing_store', 'cafe', 'restaurant', 'bar', 'beer', 'fast_food', 'bakery', 'library', 'museum', 'art_gallery', 'cinema', 'theatre', 'attraction', 'ice_cream', 'music', 'gift', 'books'):
                        els['pois'].append({'type': 'node', **ll(g['coordinates'], ext)})
    for i, k in enumerate(('roads', 'buildings', 'land', 'pois')):
        for j, el in enumerate(els[k]): el['id'] = i * 10 ** 8 + j
    json.dump(els, open(out, 'w'), separators=(',', ':'))
    print('   vector ok:', {k: len(v) for k, v in els.items()}, flush=True)

def main():
    cache = sys.argv[1]
    tmpl = json.loads(get('https://tiles.openfreemap.org/planet'))['tiles'][0]
    for name in (sys.argv[2:] or CITIES):
        lat, lon, half = CITIES[name]
        s, w, n, e = bbox(lat, lon, half)
        d = os.path.join(cache, name); os.makedirs(d, exist_ok=True)
        json.dump({'lat': lat, 'lon': lon, 'half': half, 'bbox': [s, w, n, e]}, open(os.path.join(d, 'meta.json'), 'w'))
        print(name, flush=True)
        vector(s, w, n, e, tmpl, os.path.join(d, 'vector.json'))
        raster(s, w, n, e, 13, 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', os.path.join(d, 'dem'), 'png')
        if name == 'nyc':   # USGS 的航拍影像（美国联邦政府作品，公有领域），约 1.8 米一个像素
            raster(s, w, n, e, 16, 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}', os.path.join(d, 'img'), 'jpg')
            continue
        # 2016 与 2017 两版是 CC BY 4.0（之后的年份不可商用）。哪一年云少用哪一年：SAT_YEAR=2017 python fetch.py …
        layer = 's2cloudless-2017_3857' if os.environ.get('SAT_YEAR') == '2017' else 's2cloudless_3857'
        raster(s, w, n, e, 14, 'https://tiles.maps.eox.at/wmts/1.0.0/' + layer + '/default/g/{z}/{y}/{x}.jpg', os.path.join(d, 's2'), 'jpg')
    print('DONE', flush=True)

if __name__ == '__main__':
    main()
