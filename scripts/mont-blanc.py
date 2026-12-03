"""Build the homepage's elevation-derived SVG from Mapzen Terrain Tiles.

Run with Pillow, NumPy, SciPy and contourpy. Imagery is not used.
Terrain Tile attribution: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
"""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen

import contourpy
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
URL = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium/11/{}/{}.png"
cache = Path("/tmp/gk-dem")

def tile(coord):
    x, y = coord
    local = cache / f"{x}-{y}.png"
    if local.exists():
        data = local.read_bytes()
    else:
        with urlopen(URL.format(x, y), timeout=20) as response:
            data = response.read()
    rgb = np.asarray(Image.open(BytesIO(data)).convert("RGB"), dtype=float)
    return rgb[..., 0] * 256 + rgb[..., 1] + rgb[..., 2] / 256 - 32768

with ThreadPoolExecutor(max_workers=4) as pool:
    nw, ne, sw, se = pool.map(tile, [(1062,729),(1063,729),(1062,730),(1063,730)])
area = np.block([[nw,ne],[sw,se]])[150:347:2,171:368:2]
elev = gaussian_filter(area, .72)
assert 4600 < elev.max() < 4900, elev.max()
n, m = elev.shape
# Both horizontal axes are tilted 30 degrees from horizontal (orthographic isometric).
def project(x, y, z):
    return (700 + (x-y)*6.75, 275 + (x+y)*3.897 - (z-900)*.062)

def path(points, level, closed=False):
    return "M" + " ".join(f"{x:.1f},{y:.1f}" for x,y in (project(*p, level) for p in points)) + ("Z" if closed else "")

def outline(level):
    return path([(0,0),(m-1,0),(m-1,n-1),(0,n-1)],level,True)

# Four map-block corners and the narrow drafting edges.
p, q, r = [(m-1,0),(m-1,n-1),(0,n-1)]
corners = path([p,q,r],900) + " " + path([p,q,r],690)
for point in (p,q,r):
    x1,y1 = project(*point,900); x2,y2 = project(*point,690)
    corners += f" M{x1:.1f},{y1:.1f}L{x2:.1f},{y2:.1f}"
parts = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 105 1400 980">',
    '<title>Mont Blanc massif: isometric elevation contours</title>',
    '<desc>Contours at 90-metre vertical intervals from Mapzen Terrain Tiles (SRTM data courtesy NASA/USGS). Decorative, not for navigation.</desc>',
    f'<path d="{outline(900)}" fill="#dce5eb" fill-opacity=".40" stroke="#748b9b" stroke-width="1.2"/>',
    f'<path d="{corners}" fill="none" stroke="#748b9b" stroke-width="1.2" opacity=".6"/>',
]
contours = contourpy.contour_generator(z=elev)
for z in range(1050,4800,90):
    major = (z-1050)%450 == 0
    d = " ".join(path(line,z) for line in contours.lines(z) if len(line)>2)
    if d:
        parts.append(f'<path d="{d}" fill="none" stroke="#456475" stroke-linejoin="round" stroke-width="{1.35 if major else .83}" opacity="{.90 if major else .65}"/>')
# Summit label is tied to the summit coordinates, with no fixed elevation claim.
x = (269.88-171)/2
y = (247.22-150)/2
sx, sy = project(x,y,4800)
parts.append(f'<path d="M{sx:.1f},{sy-6:.1f} l4,7 h-8z M{sx+8:.1f},{sy-2:.1f} h25 l22,-22 h74" fill="none" stroke="#456475" stroke-width="1.4"/>')
parts.append(f'<text x="{sx+60:.1f}" y="{sy-32:.1f}" fill="#456475" font-family="monospace" font-size="13" letter-spacing="2">MONT BLANC</text>')
parts.append('</svg>')
output = ROOT / "public/assets/mont-blanc.svg"
output.write_text("\n".join(parts)+"\n")
print(f"{output}: {len(parts)} elements; highest sampled point {elev.max():.0f} m")
