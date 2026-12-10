# Foliage placements for every hole, from the course dump (height grid, surface grid, trees). Output, one JSON per hole:
#   Import/Foliage/PSG_Hole<n>_foliage.json  {"grass": [...], "tuft": [...], "bush": [...]}
# each entry [x, y, z, yaw, sxy, sz] in Unreal units (cm, Unreal axes: x right, y = -yards toward the green, z up).
#   grass - clumps through the rough within 30 yd of fairway, tee, collar and green, so the edge of the cut has
#           real 3D blades where the camera looks; denser right at the cut line
#   tuft  - taller wispy grass around tree bases and along the outer rough
#   bush  - shrubs around about a third of the trees, never on fairway, green, tee or sand
# usage: python3 make_scatter.py <course_dump.json> <outDir>
import json, sys, os, math, random
import numpy as np
from scipy import ndimage

YD_CM = 91.44

def main(dump, out):
    os.makedirs(out, exist_ok=True)
    for h in json.load(open(dump)):
        rnd = random.Random(h['n'] * 101)
        nx, ny, x0, y0, st = h['nx'], h['ny'], h['x0'], h['y0'], h['st']
        H = np.array(h['h'], dtype=np.float32).reshape(ny, nx); S = np.array(h['s']).reshape(ny, nx)
        play = np.isin(S, [1, 2, 3, 4])                       # fairway, tee, fringe, green
        hazard = np.isin(S, [5, 6])                           # sand, water
        d_play = ndimage.distance_transform_edt(~play) * st   # yards from the nearest cut grass
        d_haz = ndimage.distance_transform_edt(~hazard) * st
        def height(x, y):
            fi = (x - x0) / st; fj = (y - y0) / st
            return float(ndimage.map_coordinates(H, [[fj], [fi]], order=1, mode='nearest')[0])
        def cell(x, y):
            i = int(round((x - x0) / st)); j = int(round((y - y0) / st))
            if 0 <= i < nx and 0 <= j < ny: return j, i
            return None
        def ue(x, y, z_off_cm=0.0):
            return [round(x * YD_CM, 1), round(-y * YD_CM, 1), round(height(x, y) * YD_CM + z_off_cm, 1)]
        grass, tuft, bush = [], [], []
        # grass clumps: walk the rough cells near play, density falling off with distance from the cut line
        js, iis = np.nonzero((S == 0) & (d_play <= 30) & (d_haz > 1.2))
        for j, i in zip(js, iis):
            d = d_play[j, i]
            per = 2.6 if d < 4 else (1.6 if d < 12 else 0.8)  # clumps per square yard
            k = int(per * st * st) + (1 if rnd.random() < (per * st * st) % 1 else 0)
            for _ in range(k):
                x = x0 + (i + rnd.random() - .5) * st; y = y0 + (j + rnd.random() - .5) * st
                c = cell(x, y)
                if c is None or S[c] != 0: continue
                p = ue(x, y, -2.0)
                grass.append(p + [round(rnd.random() * 360, 1), round(1.6 + rnd.random() * .8, 2), round(.9 + rnd.random() * .6, 2)])
        # tufts and bushes round the trees
        for (tx, ty, r, ht) in h['trees']:
            for _ in range(rnd.randint(3, 7)):
                a = rnd.random() * 6.283; d = r * .4 + rnd.random() * (r + 3)
                x, y = tx + math.cos(a) * d, ty + math.sin(a) * d; c = cell(x, y)
                if c is None or S[c] != 0 or d_play[c] < 2.5: continue
                tuft.append(ue(x, y, -2.0) + [round(rnd.random() * 360, 1), round(1.3 + rnd.random() * .9, 2), round(.8 + rnd.random() * .7, 2)])
            if rnd.random() < .35:
                for _ in range(rnd.randint(1, 3)):
                    a = rnd.random() * 6.283; d = r * .6 + 1 + rnd.random() * 3
                    x, y = tx + math.cos(a) * d, ty + math.sin(a) * d; c = cell(x, y)
                    if c is None or S[c] != 0 or d_play[c] < 4 or d_haz[c] < 3: continue
                    s = 90 + rnd.random() * 90                # 0.9-1.8 m shrubs (mesh is 1 m tall)
                    bush.append(ue(x, y, -8.0) + [round(rnd.random() * 360, 1), round(s / 100 * (1 + rnd.random() * .3), 2), round(s / 100, 2)])
        # sparse tufts in the far rough so it isn't a flat carpet
        js, iis = np.nonzero((S == 0) & (d_play > 12) & (d_haz > 2))
        for j, i in zip(js, iis):
            if rnd.random() < 0.05 * st * st:
                x = x0 + (i + rnd.random() - .5) * st; y = y0 + (j + rnd.random() - .5) * st
                tuft.append(ue(x, y, -2.0) + [round(rnd.random() * 360, 1), round(1.2 + rnd.random() * .8, 2), round(.7 + rnd.random() * .6, 2)])
        json.dump({'grass': grass, 'tuft': tuft, 'bush': bush}, open(os.path.join(out, 'PSG_Hole%d_foliage.json' % h['n']), 'w'), separators=(',', ':'))
        print('hole', h['n'], 'grass', len(grass), 'tuft', len(tuft), 'bush', len(bush))

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
