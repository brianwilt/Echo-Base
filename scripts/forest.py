"""Sample illustrative evergreen locations from the cached NAIP texture.

Run manually after terrain_mesh.py. Only the compact east/north pairs ship
to the phone. These are canopy samples, not a survey of individual trees.
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

assets = Path(__file__).resolve().parents[1] / 'public/assets'
rgb = np.asarray(Image.open(assets/'snowbowl.webp'), dtype=np.float32)
r, g, b = rgb.transpose(2, 0, 1)
# Same reflectance thresholds as the terrain shader. Exclude neutral tarmac,
# stone and isolated shadows. Keep the sunlit runs between the forest bands.
dense = gaussian_filter(((.98*r - .1*g + .12*b < 68) & (g > r+3)).astype('f'), 1.4)
rng = np.random.default_rng(9201)
x, y = np.meshgrid(np.arange(-2220, 2020, 14), np.arange(-1780, 1610, 14))
x += rng.integers(-5, 6, size=x.shape)
y += rng.integers(-5, 6, size=y.shape)
u = ((x / 90880 + .029) * rgb.shape[1] / .061).astype(int)
v = ((.029 - y / 110946) * rgb.shape[0] / .05).astype(int)
# Thin gradually toward the far slopes, the base parking lots and treeline.
dem = np.fromfile(assets/'peaks.bin', dtype='<i2')[401:].reshape(401, 401)
z = 2500 + dem[200+y//15, 200+x//15]/10
edge = np.maximum(abs(x+180)/2120, abs(y+100)/1680)
density = np.clip((1-edge)*2.7, 0, 1)*np.clip((3530-z)/160, 0, 1)
keep = (dense[v, u] > .48) & (rng.random(x.shape) < .64*density)
# Keep the illustrated parks, lift corridors and trail centerlines clear.
routes = json.loads((assets/'routes.json').read_text())
clearings = Image.new('1', (4600, 4000))
mask = ImageDraw.Draw(clearings)
def pixels(path):
    return [(east+2300, north+2000) for east, north in path]

for area in routes['parks'].values():
    mask.polygon(pixels(area), fill=1)
for layer in ['lifts', 'trails']:
    for parts in routes[layer].values():
        for line in parts:
            mask.line(pixels(line), fill=1, width=14)
keep &= ~np.asarray(clearings)[y+2000, x+2300]
points = np.column_stack((x[keep], y[keep])).astype('<i2')
(assets/'forest.bin').write_bytes(points.tobytes())
print(f'{len(points)} tree positions')
