# Real-map backgrounds — sources and licences

The black-and-white maps behind the IP, 构建, 合作 and games pages are rendered by `scripts/maps/` from open data.
They carry no road names or labels. Attribution is shown on every page that uses them (bottom corner).

| What | Source | Licence | Attribution shown |
|---|---|---|---|
| Roads, buildings, water, green areas, shop points | OpenStreetMap, via the Overpass API | ODbL 1.0 | © OpenStreetMap contributors |
| Elevation (contours, hill shading) | Mapzen Terrain Tiles on AWS Open Data (SRTM and other public sources) | Public / open data | listed here |
| Satellite imagery | Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016 & 2017) | CC BY 4.0 | Sentinel-2 cloudless by EOX |

Notes
- Satellite detail is limited to about 10 m per pixel, the resolution of the free Sentinel-2 data. Sharper imagery needs a licensed source.
- For a site served in mainland China, check whether a locally approved map source (for example 天地图 with its 审图号) is required before launch; the pipeline can take other tiles.
- To rebuild: `python scripts/maps/fetch.py <cache> <city…>` then `python scripts/maps/render.py <cache> public/assets/maps <city…>`.

| Aerial imagery for `nyc/` | USGS National Map imagery (USGSImageryOnly), about 1.8 m per pixel | US federal government work, public domain | USGS |

`nyc/` (Midtown Manhattan) is the map the site uses now: it is the only one with sharp imagery. The Shanghai, Hangzhou and Xi'an maps remain in the folder but use 10 m Sentinel-2 imagery.
