# PlaySpin Golf foliage library (Blender, bpy): real geometry for grass, bushes and broadleaf trees, exported as one
# glTF of separate meshes that Unreal imports as static meshes and scatters as instances.
#   Grass_Rough_A/B  - clumps of ~30 curved blades, 9-16 cm tall (golf-course rough)
#   Grass_Tuft       - taller wispy tuft (25-40 cm) for the edges of the tree lines
#   Bush_A/B/C       - dense round shrubs, 1 unit tall, of small leaf cards on twig clusters
#   Oak_A/B          - broadleaf tree, 1 unit tall: tapered trunk, forked limbs, leaf clusters at the twig ends
# Vertex colour on every mesh: R = ambient occlusion (dark inside clumps and crowns, light at the outside),
# G = sway weight for wind (0 at the ground/trunk, 1 at blade tips and outer leaves), B = tip tint (dry tips on grass).
# Materials: 'Grass', 'Leaves', 'Bark' (Unreal replaces them with its own foliage materials by name).
# usage: blender -b -P foliage.py -- <out.glb>      (or /tmp/bvenv/bin/python foliage.py <out.glb>)
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix, Quaternion


def new_bm():
    bm = bmesh.new(); col = bm.loops.layers.color.new('Col'); return bm, col


def paint(bm, col, faces, fn):
    for f in faces:
        for l in f.loops:
            l[col] = fn(l.vert.co)


def blade(bm, col, root, h, w, lean_dir, bend, rnd, mat):
    """One grass blade: a 4-segment tapering strip that curves over; returns its faces."""
    segs = 4; up = Vector((0, 0, 1)); side = Vector((-lean_dir.y, lean_dir.x, 0)).normalized() if lean_dir.length > 1e-6 else Vector((1, 0, 0))
    left, right = [], []
    for i in range(segs + 1):
        t = i / segs
        p = root + up * (h * t) + lean_dir * (bend * h * t * t)
        p.z -= bend * .35 * h * t * t * t
        ww = w * (1 - t) ** .8 * .5
        left.append(bm.verts.new(p - side * ww)); right.append(bm.verts.new(p + side * ww))
    faces = []
    for i in range(segs):
        f = bm.faces.new((left[i], right[i], right[i + 1], left[i + 1])); f.material_index = mat; f.smooth = True; faces.append(f)
    return faces


def grass_clump(name, seed, n, hmin, hmax, radius, bend):
    rnd = random.Random(seed); bm, col = new_bm()
    for k in range(n):
        a = rnd.random() * 6.283; r = radius * math.sqrt(rnd.random())
        root = Vector((math.cos(a) * r, math.sin(a) * r, -.01))
        h = hmin + (hmax - hmin) * rnd.random()
        la = a + (rnd.random() - .5) * 1.4
        fs = blade(bm, col, root, h, h * (.06 + rnd.random() * .03), Vector((math.cos(la), math.sin(la), 0)), bend * (.4 + rnd.random()), rnd, 0)
        dry = rnd.random() ** 3
        paint(bm, col, fs, lambda co, h=h, dry=dry: (0.35 + .65 * min(1, max(0, co.z / h)), min(1, max(0, co.z / h)) ** 1.5, dry * min(1, co.z / h), 1))
    return finish(name, bm, ['Grass'])


def leaf_card(bm, center, normal, size, rnd, mat):
    """A small leaf: a pointed diamond (2 triangles) facing roughly along normal, twisted randomly."""
    n = normal.normalized()
    t = n.cross(Vector((0, 0, 1)));
    if t.length < 1e-4: t = Vector((1, 0, 0))
    t.normalize(); b = n.cross(t)
    ang = rnd.random() * 6.283; ax = t * math.cos(ang) + b * math.sin(ang); ay = n.cross(ax)
    L, W = size, size * .45
    v = [bm.verts.new(center - ax * L * .5), bm.verts.new(center + ay * W * .5), bm.verts.new(center + ax * L * .5), bm.verts.new(center - ay * W * .5)]
    f = bm.faces.new(v); f.material_index = mat; f.smooth = False
    return f


def tube(bm, a, b, r0, r1, sides, mat):
    axis = (b - a); L = axis.length
    if L < 1e-6: return []
    axis.normalize(); rot = axis.to_track_quat('Z', 'Y').to_matrix()
    rings = [[bm.verts.new(a + axis * (L * t) + rot @ Vector((math.cos(6.2832 * i / sides) * (r0 + (r1 - r0) * t), math.sin(6.2832 * i / sides) * (r0 + (r1 - r0) * t), 0))) for i in range(sides)] for t in (0., 1.)]
    fs = []
    for i in range(sides):
        f = bm.faces.new((rings[0][i], rings[0][(i + 1) % sides], rings[1][(i + 1) % sides], rings[1][i])); f.material_index = mat; f.smooth = True; fs.append(f)
    return fs


def leaf_cluster(bm, col, c, radius, count, leaf, rnd, crown_c, crown_r, mat):
    fs = []
    for _ in range(count):
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1) * .8)).normalized()
        p = c + d * radius * rnd.random() ** .5
        fs.append(leaf_card(bm, p, d + Vector((0, 0, .6)), leaf * (.75 + rnd.random() * .5), rnd, mat))
    def shade(co):
        out = min(1, (co - crown_c).length / crown_r)          # outside of the crown is lit, inside is shaded
        return (0.25 + .75 * out ** 1.5, .3 + .7 * out, 0, 1)
    paint(bm, col, fs, shade)
    return fs


def bush(name, seed):
    rnd = random.Random(seed); bm, col = new_bm()
    centre = Vector((0, 0, .5)); fs_twig = []
    clusters = []
    for k in range(12):
        a = rnd.random() * 6.283; e = rnd.random() * 1.1 - .15
        p = centre + Vector((math.cos(a) * .36 * math.cos(e), math.sin(a) * .36 * math.cos(e), .3 * math.sin(e) - .08))
        clusters.append(p)
        fs_twig += tube(bm, Vector((rnd.gauss(0, .03), rnd.gauss(0, .03), 0)), p, .025, .008, 5, 1)
    paint(bm, col, fs_twig, lambda co: (.3, co.z * .5, 0, 1))
    for p in clusters:
        leaf_cluster(bm, col, p, .27, 230, .085, rnd, centre, .6, 0)
    leaf_cluster(bm, col, centre + Vector((0, 0, .05)), .36, 420, .085, rnd, centre, .6, 0)
    leaf_cluster(bm, col, centre + Vector((0, 0, -.28)), .3, 200, .085, rnd, centre, .6, 0)   # skirt down to the ground
    return finish(name, bm, ['Leaves', 'Bark'])


def oak(name, seed):
    rnd = random.Random(seed); bm, col = new_bm()
    bark_fs = []
    base, top = Vector((0, 0, -.02)), Vector((rnd.gauss(0, .02), rnd.gauss(0, .02), .36))
    bark_fs += tube(bm, base, top, .036, .024, 10, 1)
    crown_c = Vector((0, 0, .66)); crown_r = .38
    tips = []
    for k in range(rnd.randint(4, 6)):                       # main limbs fork from the top of the trunk
        a = k * 2.4 + rnd.random() * .6; e = .5 + rnd.random() * .5
        mid = top + Vector((math.cos(a) * .17, math.sin(a) * .17, .14 * e + .05))
        bark_fs += tube(bm, top, mid, .026, .015, 7, 1)
        for j in range(rnd.randint(2, 4)):                   # secondary branches toward the crown surface
            a2 = a + (rnd.random() - .5) * 1.6
            tip = mid + Vector((math.cos(a2) * .14, math.sin(a2) * .14, .06 + rnd.random() * .16))
            bark_fs += tube(bm, mid, tip, .013, .005, 5, 1)
            tips.append(tip)
    paint(bm, col, bark_fs, lambda co: (.35 + .4 * min(1, co.z / .6), max(0, co.z - .4), 0, 1))
    for t in tips:
        leaf_cluster(bm, col, t, .15 + rnd.random() * .05, 330, .055, rnd, crown_c, crown_r * 1.15, 0)
    for _ in range(10):                                       # fill so the crown reads as one mass from a distance
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, .6))).normalized()
        leaf_cluster(bm, col, crown_c + d * crown_r * .5, .18, 260, .055, rnd, crown_c, crown_r * 1.15, 0)
    return finish(name, bm, ['Leaves', 'Bark'])


MATS = {}
def get_mat(name):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    c = {'Grass': (.07, .16, .03, 1), 'Leaves': (.06, .13, .03, 1), 'Bark': (.09, .07, .05, 1)}[name]
    bsdf.inputs['Base Color'].default_value = c
    vc = m.node_tree.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    MATS[name] = m; return m


def finish(name, bm, mats):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free()
    for mname in mats: me.materials.append(get_mat(mname))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o


def build(out):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = [grass_clump('Grass_Rough_A', 1, 34, .09, .15, .12, .35),
            grass_clump('Grass_Rough_B', 2, 28, .07, .13, .10, .5),
            grass_clump('Grass_Tuft', 3, 22, .25, .42, .10, .6),
            bush('Bush_A', 11), bush('Bush_B', 12), bush('Bush_C', 13),
            oak('Oak_A', 21), oak('Oak_B', 22)]
    # every mesh sits at the origin: Unreal imports each as its own static mesh with its pivot at the base
    for o in objs: print(o.name, len(o.data.polygons), 'faces')
    export(out)


def export(out):
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    kw = dict(filepath=out, export_format='GLB', export_apply=True)
    if 'export_vertex_color' in props: kw['export_vertex_color'] = 'ACTIVE'
    elif 'export_colors' in props: kw['export_colors'] = True
    if 'export_all_vertex_colors' in props: kw['export_all_vertex_colors'] = True
    bpy.ops.export_scene.gltf(**kw)
    print('exported', out)


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    build(argv[0] if argv else '/tmp/PSG_Foliage.glb')
