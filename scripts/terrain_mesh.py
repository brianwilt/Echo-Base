"""Prepare the offline San Francisco Peaks height field and NAIP textures.

Run manually with numpy, scipy and Pillow. No external requests at app runtime.
Coordinates use a local east/north tangent plane in metres at Snowbowl.
"""
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

ASSETS = Path(__file__).resolve().parents[1] / 'public/assets'
REGION = '-111.77,35.245,-111.60,35.415'
DETAIL = '-111.725,35.31,-111.664,35.36'


def export(service, extent, size, fmt):
    url = (f'https://{service}/ImageServer/exportImage?bbox={extent}&bboxSR=4326'
           f'&imageSR=4326&size={size}&format={fmt}&f=image')
    return Image.open(BytesIO(urlopen(url, timeout=180).read()))


def heights(dem):
    # 15 m spacing over the resort, increasingly coarse toward the horizon.
    n = np.arange(-200, 201)
    axis = n * 15 + np.sign(n) * np.maximum(0, abs(n) - 140)**2
    east, north = np.meshgrid(axis, axis)
    lon = -111.696 + east / 90880
    lat = 35.331 + north / 110946
    px = 1536 / .17
    z = map_coordinates(np.asarray(dem), [(35.415-lat)*px-.5, (lon+111.77)*px-.5], order=1)
    assert 1900 < z.min() < z.max() < 4000
    # Each row and column uses the same spacing. Elevations in decimetres above 2500 m.
    data = np.concatenate((axis, np.rint((z.ravel()-2500)*10)))
    (ASSETS/'peaks.bin').write_bytes(data.astype('<i2').tobytes())


if __name__ == '__main__':
    heights(export('elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation',
                   REGION, '1536,1536', 'tiff&pixelType=F32'))
    for extent, size, name in [(REGION, '2400,2400', 'peaks'), (DETAIL, '3200,2623', 'snowbowl')]:
        texture = export('imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery',
                         extent, size, 'jpg')
        texture.save(ASSETS / f'{name}.webp', quality=82)
