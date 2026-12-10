# Surface masks for the Unreal ground material, one RGBA PNG per hole, laid out exactly like the painted
# ground texture tex_<n>.jpg (same texRect, so the terrain's existing UVs fit).
#   R = green and collar together: 1.0 on the green, 0.5 on its collar ring, 0 elsewhere (a collar always rings a green,
#       so one channel holds both and edges blend correctly); G = fairway + tee; B = sand.  Rough = what's left.
#   No alpha channel: Unreal drops it when it compresses the texture.
# Edges are rebuilt from signed distance fields at 4 px per yard, so the green and bunker edges are crisp curves
# rather than the 1-yard steps of the surface grid.
# usage: python3 make_masks.py <course_dump.json> <outDir>
import json, sys, os
import numpy as np
from scipy import ndimage
from PIL import Image

PX = 4.0  # pixels per yard
COLLAR = 1.6  # yards of collar round each green

def sdf(mask, px):
    # signed distance (yards): negative inside the region, positive outside
    inside = ndimage.distance_transform_edt(mask) / px
    outside = ndimage.distance_transform_edt(~mask) / px
    return outside - inside

def soft(d, w):
    # 1 inside, 0 outside, smooth over w yards
    return np.clip(0.5 - d / w, 0, 1)

def main(dump, out):
    holes = json.load(open(dump)); os.makedirs(out, exist_ok=True)
    for h in holes:
        nx, ny, x0, y0, st = h['nx'], h['ny'], h['x0'], h['y0'], h['st']
        S = np.array(h['s'], dtype=np.int16).reshape(ny, nx)
        tr = h['texRect']; W = int(round(tr['wYd'] * PX)); H = int(round(tr['hYd'] * PX))
        # world yard coordinates of each pixel centre (row 0 = far end y1, like the painted texture)
        xs = tr['x0'] + (np.arange(W) + .5) / PX
        ys = tr['y1'] - (np.arange(H) + .5) / PX
        fi = (xs - x0) / st; fj = (ys - y0) / st
        J, I = np.meshgrid(fj, fi, indexing='ij')

        def layer(codes):
            m = np.isin(S, codes).astype(np.float32)
            # smooth the 1-yd grid, sample it at pixel resolution, then threshold to get a clean curve
            m = ndimage.gaussian_filter(m, 0.8)
            v = ndimage.map_coordinates(m, [J, I], order=1, mode='nearest')
            return v > 0.5

        green = layer([4]); fair = layer([1, 2]); sand = layer([5]); fringe = layer([3])
        dg = sdf(green, PX); ds = sdf(sand, PX)
        R = soft(dg, 0.35)
        A = soft(ds, 0.45)
        collar = np.maximum(soft(dg - COLLAR, 0.6) * (1 - R), fringe.astype(np.float32) * (1 - R))
        B = np.clip(collar, 0, 1) * (1 - A)
        G = soft(sdf(fair, PX), 0.5) * (1 - R) * (1 - A)
        img = np.stack([np.clip(0.5 * np.maximum(R, B) + 0.5 * R, 0, 1) * (1 - A), G, A], -1)
        Image.fromarray((img * 255 + .5).astype(np.uint8), 'RGB').save(os.path.join(out, 'T_PSG_Hole%d_Mask.png' % h['n']))
        print('hole', h['n'], W, H, 'green px', int(green.sum()))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
