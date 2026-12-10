# Pine trees for PlaySpin Golf (Blender, bpy), modelled on the owner's reference board: tall straight bare trunks,
# a few dead branch stubs, and a high, irregular crown of needle clumps on short limbs (loblolly-pine style).
# make_pine(seed) builds one tree of unit height (z 0..1) as a single mesh with two materials: bark (0) and needles (1).
import bpy, bmesh, math, random
from mathutils import Vector, Matrix


def _clump(bm, center, radius, flat, rnd, mat_idx):
    """A noisy, flattened needle clump (icosphere) - the pine's foliage pads."""
    res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    for v in res['verts']:
        d = v.co.normalized()
        n = 1 + (rnd.random() - .5) * .55 + .22 * math.sin(d.x * 9 + d.y * 6 + d.z * 4)
        v.co = Vector((d.x * radius * n, d.y * radius * n, d.z * radius * n * flat)) + center
    for f in {f for v in res['verts'] for f in v.link_faces}:
        f.material_index = mat_idx; f.smooth = True


def _tube(bm, a, b, r0, r1, sides, mat_idx):
    """A tapered tube from a to b (trunk or limb)."""
    axis = (b - a); L = axis.length; axis.normalize()
    rot = axis.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    rings = []
    for t in (0.0, 1.0):
        r = r0 + (r1 - r0) * t
        ring = [bm.verts.new(a + axis * (L * t) + (rot @ Vector((math.cos(2 * math.pi * i / sides) * r, math.sin(2 * math.pi * i / sides) * r, 0)))) for i in range(sides)]
        rings.append(ring)
    for i in range(sides):
        f = bm.faces.new((rings[0][i], rings[0][(i + 1) % sides], rings[1][(i + 1) % sides], rings[1][i])); f.material_index = mat_idx; f.smooth = True
    cap = bm.faces.new(list(reversed(rings[1]))); cap.material_index = mat_idx


def make_pine(seed, bark, needles, name='Pine'):
    rnd = random.Random(seed)
    bm = bmesh.new()
    lean = Vector(((rnd.random() - .5) * .04, (rnd.random() - .5) * .04, 0))
    crown_base = .55 + rnd.random() * .12          # bare trunk for the lower 55-67% of the height
    # trunk in a few segments with a slight wander, tapering from ~1.6% to ~0.5% of the height
    pts = [Vector((0, 0, -.02))]
    for k in range(1, 6):
        t = k / 5
        pts.append(Vector(((rnd.random() - .5) * .012, (rnd.random() - .5) * .012, t * .97)) + lean * t)
    for k in range(5):
        _tube(bm, pts[k], pts[k + 1], .017 - .0024 * k, .017 - .0024 * (k + 1), 9, 0)
    # dead branch stubs on the bare trunk
    for k in range(rnd.randint(2, 5)):
        z = .25 + rnd.random() * (crown_base - .3); ang = rnd.random() * 6.28
        a = Vector((0, 0, z)) + lean * z
        _tube(bm, a, a + Vector((math.cos(ang) * .05, math.sin(ang) * .05, .015)), .0035, .001, 5, 0)
    # crown: limbs radiating from the upper trunk, each carrying 1-3 needle clumps; denser and smaller toward the top
    nl = rnd.randint(15, 20)
    for k in range(nl):
        t = k / (nl - 1)
        z = crown_base + t * (.93 - crown_base)
        ang = k * 2.4 + rnd.random() * .8
        reach = (.15 + rnd.random() * .08) * (1 - .5 * t)
        a = Vector((0, 0, z)) + lean * z
        b = a + Vector((math.cos(ang) * reach, math.sin(ang) * reach, .04 + rnd.random() * .05))
        _tube(bm, a, b, .006 * (1 - .5 * t), .002, 5, 0)
        # needle pads cluster toward the limb tips, leaving the inner crown open so sky shows through
        for j in range(rnd.randint(2, 4)):
            c = a.lerp(b, .45 + .55 * rnd.random()) + Vector(((rnd.random() - .5) * .06, (rnd.random() - .5) * .06, .005 + rnd.random() * .03))
            _clump(bm, c, (.04 + rnd.random() * .032) * (1 - .3 * t), .5 + rnd.random() * .25, rnd, 1)
    # rounded top tuft
    _clump(bm, Vector((0, 0, .955)) + lean, .05, .9, rnd, 1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    me.materials.append(bark); me.materials.append(needles)
    return me
