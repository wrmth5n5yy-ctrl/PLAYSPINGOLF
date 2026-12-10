# Builds PlaySpin Golf holes as glTF models for the Unreal version, from the web game's own terrain export
# (course_dump.json: height grid + surface grid in yards). Run: /tmp/bvenv/bin/python build_holes.py course_dump.json outdir
import bpy, bmesh, json, sys, math, random
from mathutils import Vector
YD = 0.9144
src, outdir = sys.argv[-2], sys.argv[-1]
holes = json.load(open(src))
SURF = ['rough', 'fairway', 'tee', 'fringe', 'green', 'sand', 'water']
def hexcol(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) / 255 for i in (0, 2, 4)) + (1,)
def lin(c): return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c[:3]) + (1,)
def mat(name, col, rough=.9, metal=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if alpha < 1: b.inputs['Alpha'].default_value = alpha
    return m
for h in holes:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    th = h['th']
    cols = {'rough': hexcol(th['rough']), 'fairway': hexcol(th['fair']), 'tee': hexcol(th['tee']), 'fringe': hexcol('#74c864'), 'green': hexcol(th['green']), 'sand': hexcol(th['sand']), 'water': hexcol('#6a9a6a')}
    mats = {k: mat('M_' + k.capitalize(), cols[k], .55 if k in ('green', 'fringe') else .9) for k in SURF}
    nx, ny, x0, y0, st = h['nx'], h['ny'], h['x0'], h['y0'], h['st']
    H, S = h['h'], h['s']
    me = bpy.data.meshes.new('Terrain'); bm = bmesh.new()
    vs = [bm.verts.new(((x0 + i * st) * YD, (y0 + j * st) * YD, H[j * nx + i] * YD)) for j in range(ny) for i in range(nx)]
    for k in SURF: me.materials.append(mats[k])
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i; f = bm.faces.new((vs[a], vs[a + 1], vs[a + nx + 1], vs[a + nx]))
            c = [S[a], S[a + 1], S[a + nx], S[a + nx + 1]]; f.material_index = max(set(c), key=c.count)
            f.smooth = True
    bm.to_mesh(me); bm.free()
    terr = bpy.data.objects.new('Terrain', me); bpy.context.scene.collection.objects.link(terr)
    # water: one sheet per pond at its surface level, clipped to water cells
    wz = [z for z in h['water']]
    if wz:
        wm = mat('M_Water', hexcol(th['water']), .05, 0, .85)
        me2 = bpy.data.meshes.new('Water'); bm = bmesh.new(); vm = {}
        for j in range(ny - 1):
            for i in range(nx - 1):
                a = j * nx + i
                if S[a] != 6: continue
                quad = []
                for (ii, jj) in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                    if (ii, jj) not in vm: vm[(ii, jj)] = bm.verts.new(((x0 + ii * st) * YD, (y0 + jj * st) * YD, (max(wz) - .15) * YD))
                    quad.append(vm[(ii, jj)])
                bm.faces.new(quad)
        bm.to_mesh(me2); bm.free(); me2.materials.append(wm)
        wo = bpy.data.objects.new('Water', me2); bpy.context.scene.collection.objects.link(wo)
    def hat(x, y):
        i = min(nx - 1, max(0, round((x - x0) / st))); j = min(ny - 1, max(0, round((y - y0) / st))); return H[j * nx + i]
    # trees: low-poly trunk + layered canopy, instanced
    trunk = mat('M_Bark', hexcol('#5a4030')); leaf = mat('M_Leaves', hexcol('#2f6b34'), .8)
    bpy.ops.mesh.primitive_cylinder_add(vertices=7, radius=.18, depth=1, location=(0, 0, .5)); tr = bpy.context.object; tr.data.materials.append(trunk)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(0, 0, 0)); cn = bpy.context.object; cn.data.materials.append(leaf)
    rnd = random.Random(h['n'] * 7)
    for v in cn.data.vertices: v.co *= 1 + (rnd.random() - .5) * .25
    proto_t, proto_c = tr.data, cn.data; bpy.data.objects.remove(tr); bpy.data.objects.remove(cn)
    trees = bpy.data.collections.new('Trees'); bpy.context.scene.collection.children.link(trees)
    for k, (tx, ty, r, ht) in enumerate(h['trees']):
        z = hat(tx, ty) * YD
        t = bpy.data.objects.new(f'Trunk_{k}', proto_t); t.location = (tx * YD, ty * YD, z); t.scale = (1 + r * .15, 1 + r * .15, ht * YD * .55); trees.objects.link(t)
        c = bpy.data.objects.new(f'Canopy_{k}', proto_c); c.location = (tx * YD, ty * YD, z + ht * YD * .62); c.scale = (r * YD * 1.1, r * YD * 1.1, ht * YD * .42); c.rotation_euler[2] = rnd.random() * 6.28; trees.objects.link(c)
    # flag and cup
    px, py = h['pin']; pz = hat(px, py) * YD
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.012, depth=2.3, location=(px * YD, py * YD, pz + 1.15)); pole = bpy.context.object; pole.name = 'FlagPole'; pole.data.materials.append(mat('M_Pole', (1, 1, 1, 1), .4))
    bpy.ops.mesh.primitive_plane_add(size=1, location=(px * YD + .3, py * YD, pz + 2.05)); fl = bpy.context.object; fl.name = 'Flag'; fl.scale = (.6, 1, .4); fl.rotation_euler[0] = math.pi / 2; fl.data.materials.append(mat('M_Flag', hexcol('#e33b2e'), .7))
    # markers so Unreal can place the player start and the camera
    for name, loc in (('TeeMarker', (0, 0, hat(0, 0) * YD)), ('PinMarker', (px * YD, py * YD, pz))):
        e = bpy.data.objects.new(name, None); e.location = loc; bpy.context.scene.collection.objects.link(e)
    out = f"{outdir}/PSG_Hole{h['n']}.glb"
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_extras=True)
    print('wrote', out)
