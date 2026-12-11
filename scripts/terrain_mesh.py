"""Build the offline terrain mesh from a USGS 3DEP export in WGS84.

Pass the GeoTIFF cropped to -111.727,35.303,-111.653,35.366
with a 256 × 224 grid and square degree pixels, as returned by USGS exportImage.
This is an asset-generation tool. The site build uses the committed mesh.
"""

from argparse import ArgumentParser
from base64 import b64encode
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

# Lift terminals and the Agassiz summit in geographic and printed-map coordinates.
# The artwork is a perspective illustration, so these only approximate registration.
ANCHORS = [
    (-111.705188, 35.330425, 743.35, 548.14), (-111.685634, 35.326131, 713.21, 159.29),
    (-111.709506, 35.330344, 799.95, 601.19), (-111.691594, 35.326382, 761.11, 242.51),
    (-111.710431, 35.331841, 721.84, 653.46), (-111.701937, 35.333372, 481.12, 524.54),
    (-111.710242, 35.329936, 832.79, 597.20), (-111.702713, 35.326386, 890, 388.09),
    (-111.713456, 35.334074, 462.66, 826.88), (-111.708615, 35.333232, 557.16, 658.74),
    (-111.705170, 35.331721, 637.25, 555.80), (-111.695541, 35.332993, 388.77, 386.91),
    (-111.677715, 35.325973, 615, 49),
]
WEST, NORTH, STRIDE = -111.727, 35.366875, .074 / 256
METERS_EAST, METERS_NORTH = 90880, 110946
X0, Y0 = -111.696, 35.331
BASE_HEIGHT = 2800


def sample(grid, lon, lat):
    return map_coordinates(grid, [(NORTH - lat) / STRIDE - .5, (lon - WEST) / STRIDE - .5], order=1)


def position(grid, lon, lat):
    height = sample(grid, lon, lat)
    return np.column_stack(((lon - X0) * METERS_EAST, (lat - Y0) * METERS_NORTH, height - BASE_HEIGHT, np.ones_like(height)))


def projected_art(model, known_points, target):
    projection = np.linalg.lstsq(known_points, target, rcond=None)[0]
    residual = target - known_points @ projection
    distance = np.linalg.norm(model[:, None, :2] - known_points[None, :, :2], axis=2)
    weight = np.exp(-.5 * (distance / 540) ** 2)
    return model @ projection + weight @ residual / (weight.sum(axis=1, keepdims=True) + .22)


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("elevation_tiff", type=Path)
    parser.add_argument("--output", type=Path, default=Path("public/assets/terrain-mesh.json"))
    args = parser.parse_args()
    elevation = np.asarray(Image.open(args.elevation_tiff))
    if elevation.shape != (224, 256) or not np.isfinite(elevation).all():
        raise ValueError("Expected a 256 × 224 finite elevation grid")
    columns, rows = 153, 117
    west, east, south, north = -111.721, -111.669, 35.310, 35.350
    lon, lat = np.meshgrid(np.linspace(west, east, columns), np.linspace(south, north, rows))
    model = position(elevation, lon.ravel(), lat.ravel())
    anchors = np.array(ANCHORS)
    known = position(elevation, anchors[:, 0], anchors[:, 1])
    paint = projected_art(model, known, anchors[:, 2:])
    vertices = np.rint(np.column_stack((model[:, 2], paint))).astype("<i2")
    payload = {
        "columns": columns, "rows": rows,
        "width": round((east - west) * METERS_EAST), "length": round((north - south) * METERS_NORTH),
        "baseElevation": BASE_HEIGHT,
        "samples": b64encode(vertices.tobytes()).decode("ascii"),
    }
    args.output.write_text(json.dumps(payload, separators=(",", ":")) + "\n")
    error = np.linalg.norm(projected_art(known, known, anchors[:, 2:]) - anchors[:, 2:], axis=1)
    print(f"{columns} × {rows} vertices, mean lift/peak alignment residual {error.mean():.1f} map points")


if __name__ == "__main__":
    main()
