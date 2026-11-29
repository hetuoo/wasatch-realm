#!/usr/bin/env python3
"""Download real elevation for Salt Lake + Utah County and bake it into the game.

Source: AWS Terrain Tiles (Mapzen terrarium encoding, public, no key).
Output: public/data/heights.bin  (Float32, GRID x GRID, meters above sea level,
        lakes already carved into lakebeds)
        public/data/water.bin    (Uint8 mask: 0 land, 1 Utah Lake, 2 Great Salt Lake)
        public/data/meta.json    (bounds, grid size, lake levels)
"""
import io, json, math, os, sys, urllib.request
from collections import deque
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
# DEM_OUT=data-x2 DEM_GRID=1280 bakes the 2x-scale map's data next to the normal one (see MAP_SCALE in src/world/terrain.js)
OUT = os.path.join(HERE, '..', 'public', os.environ.get('DEM_OUT', 'data'))
CACHE = os.path.join(HERE, 'tiles')

# Salt Lake County + Utah County (union of both, slightly padded)
LAT_MIN, LAT_MAX = 39.80, 40.86
LON_MIN, LON_MAX = -112.30, -110.86
Z = 12
GRID = int(os.environ.get("DEM_GRID", 640))

def lonlat_to_tile(lon, lat, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y

def tile(z, x, y):
    p = os.path.join(CACHE, f'{z}_{x}_{y}.png')
    if not os.path.exists(p):
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
        data = urllib.request.urlopen(url, timeout=30).read()
        open(p, 'wb').write(data)
    a = np.asarray(Image.open(p).convert('RGB')).astype(np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768

x0, y0 = lonlat_to_tile(LON_MIN, LAT_MAX, Z)
x1, y1 = lonlat_to_tile(LON_MAX, LAT_MIN, Z)
tx0, ty0, tx1, ty1 = int(x0), int(y0), int(x1), int(y1)
print(f'tiles x {tx0}..{tx1}, y {ty0}..{ty1} = {(tx1-tx0+1)*(ty1-ty0+1)} tiles')
W, H = (tx1 - tx0 + 1) * 256, (ty1 - ty0 + 1) * 256
mosaic = np.zeros((H, W))
for ty in range(ty0, ty1 + 1):
    for tx in range(tx0, tx1 + 1):
        mosaic[(ty-ty0)*256:(ty-ty0+1)*256, (tx-tx0)*256:(tx-tx0+1)*256] = tile(Z, tx, ty)
        sys.stdout.write('.'); sys.stdout.flush()
print()

# Resample onto a regular lat/lon grid (row 0 = north) with bilinear filtering
lats = np.linspace(LAT_MAX, LAT_MIN, GRID)
lons = np.linspace(LON_MIN, LON_MAX, GRID)
px = np.array([(lonlat_to_tile(lo, 40, Z)[0] - tx0) * 256 for lo in lons])
py = np.array([(lonlat_to_tile(LON_MIN, la, Z)[1] - ty0) * 256 for la in lats])
PX, PY = np.meshgrid(px, py)
ix, iy = np.floor(PX).astype(int), np.floor(PY).astype(int)
fx, fy = PX - ix, PY - iy
ix = np.clip(ix, 0, W - 2); iy = np.clip(iy, 0, H - 2)
h = (mosaic[iy, ix] * (1-fx) * (1-fy) + mosaic[iy, ix+1] * fx * (1-fy)
     + mosaic[iy+1, ix] * (1-fx) * fy + mosaic[iy+1, ix+1] * fx * fy)

def to_cell(lat, lon):
    r = round((LAT_MAX - lat) / (LAT_MAX - LAT_MIN) * (GRID - 1))
    c = round((lon - LON_MIN) / (LON_MAX - LON_MIN) * (GRID - 1))
    return r, c

def flood(seed_latlon, level):
    """Lake = connected cells at or below `level` reachable from the seed."""
    r0, c0 = to_cell(*seed_latlon)
    mask = np.zeros(h.shape, bool)
    if h[r0, c0] > level:
        print('  seed above level!', h[r0, c0], level)
    q = deque([(r0, c0)]); mask[r0, c0] = True
    while q:
        r, c = q.popleft()
        for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
            rr, cc = r+dr, c+dc
            if 0 <= rr < GRID and 0 <= cc < GRID and not mask[rr, cc] and h[rr, cc] <= level:
                mask[rr, cc] = True; q.append((rr, cc))
    return mask

utah_seed, gsl_seed = (40.20, -111.80), (40.80, -112.25)
print('Utah Lake seed elevation', h[to_cell(*utah_seed)], ' GSL seed elevation', h[to_cell(*gsl_seed)])
UTAH_LEVEL = 1370.05
GSL_LEVEL = 1280.0
water = np.zeros(h.shape, np.uint8)
m1 = flood(utah_seed, UTAH_LEVEL); water[m1] = 1
m2 = flood(gsl_seed, GSL_LEVEL); water[m2 & ~m1] = 2
print('utah lake cells', m1.sum(), ' gsl cells', m2.sum())

# Carve lakebeds: deeper the further from shore (distance transform via BFS)
def carve(mask, level, maxdepth):
    dist = np.full(h.shape, 0, np.int32)
    q = deque()
    for r, c in zip(*np.nonzero(mask)):
        for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
            rr, cc = r+dr, c+dc
            if 0 <= rr < GRID and 0 <= cc < GRID and not mask[rr, cc]:
                dist[r, c] = 1; q.append((r, c)); break
    while q:
        r, c = q.popleft()
        for dr, dc in ((1,0),(-1,0),(0,1),(0,-1)):
            rr, cc = r+dr, c+dc
            if 0 <= rr < GRID and 0 <= cc < GRID and mask[rr, cc] and dist[rr, cc] == 0:
                dist[rr, cc] = dist[r, c] + 1; q.append((rr, cc))
    d = np.minimum(dist, 14) / 14.0
    h[mask] = level - 1.5 - maxdepth * np.sqrt(d[mask])

carve(m1, UTAH_LEVEL, 18)
carve(m2 & ~m1, GSL_LEVEL, 10)

os.makedirs(OUT, exist_ok=True)
h.astype('<f4').tofile(os.path.join(OUT, 'heights.bin'))
water.tofile(os.path.join(OUT, 'water.bin'))
json.dump({
    'grid': GRID, 'latMin': LAT_MIN, 'latMax': LAT_MAX, 'lonMin': LON_MIN, 'lonMax': LON_MAX,
    'utahLakeLevel': UTAH_LEVEL, 'gslLevel': GSL_LEVEL,
    'minH': float(h.min()), 'maxH': float(h.max()),
    'source': 'AWS Terrain Tiles (terrarium), zoom %d' % Z,
}, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
print('elev range', h.min(), h.max())

# Preview image for sanity checks
img = ((h - h.min()) / (h.max() - h.min()) * 255).astype(np.uint8)
rgb = np.stack([img]*3, -1)
rgb[water == 1] = [40, 90, 200]; rgb[water == 2] = [90, 160, 220]
Image.fromarray(rgb).save(os.path.join(HERE, 'preview.png'))
print('done')
