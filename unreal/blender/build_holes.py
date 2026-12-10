# Builds PlaySpin Golf holes as glTF models for the Unreal version, from the web game's own terrain export
# (dump_course.mjs -> course_dump.json + tex_<n>.jpg: height grid, surface grid, ponds, trees, pin, painted ground).
# Run: /tmp/bvenv/bin/python build_holes.py <dumpDir>/course_dump.json <outDir>
# Terrain: one mesh textured with the game's own painted ground (mown stripes, fairway/green edges, bunkers, tees), so
# edges are as crisp as on the website at any mesh density; the mesh is decimated where the ground is flat.
# Without a texture in the dump it falls back to one material per surface type.
# Trees: mostly tall pines (pines.py: bare trunk, high clumpy crown, 3 variants) mixed with broadleaf trees, as on the
# owner's reference board; shared meshes, per-tree size and turn.
# Also: water sheets, flag and cup, tee markers, and TeeMarker / PinMarker empties for the Unreal level script.
import bpy, bmesh, json, sys, math, random, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pines import make_pine
from mathutils import Vector
YD = 0.9144
src, outdir = sys.argv[-2], sys.argv[-1]
holes = json.load(open(src)); srcdir = os.path.dirname(os.path.abspath(src))
os.makedirs(outdir, exist_ok=True)
SURF = ['rough', 'fairway', 'tee', 'fringe', 'green', 'sand', 'water']
def hexcol(h): h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) / 255 for i in (0, 2, 4)) + (1,)
def lin(c): return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c[:3]) + (1,)
def mat(name, col, rough=.9, metal=0.0, alpha=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        for attr, val in (('surface_render_method', 'BLENDED'), ('blend_method', 'BLEND')):
            try: setattr(m, attr, val); break
            except Exception: pass
    return m
def tex_mat(name, path, rough=.92):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(path); im.extension = 'EXTEND'
    nt.links.new(im.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    return m
def link(o, coll=None): (coll or bpy.context.scene.collection).objects.link(o); return o
def join_meshes(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o

for h in holes:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    th = h['th']; nx, ny, x0, y0, st = h['nx'], h['ny'], h['x0'], h['y0'], h['st']; H, S = h['h'], h['s']
    hat = lambda x, y: H[min(ny - 1, max(0, round((y - y0) / st))) * nx + min(nx - 1, max(0, round((x - x0) / st)))]
    # ---- terrain ----
    me = bpy.data.meshes.new('Terrain'); bm = bmesh.new()
    vs = [bm.verts.new(((x0 + i * st) * YD, (y0 + j * st) * YD, H[j * nx + i] * YD)) for j in range(ny) for i in range(nx)]
    textured = 'tex' in h and os.path.exists(os.path.join(srcdir, h['tex']))
    if textured:
        tr = h['texRect']; uvl = bm.loops.layers.uv.new('UVMap')
        me.materials.append(tex_mat('M_Ground', os.path.join(srcdir, h['tex'])))
    else:
        cols = {'rough': hexcol(th['rough']), 'fairway': hexcol(th['fair']), 'tee': hexcol(th['tee']), 'fringe': hexcol('#74c864'), 'green': hexcol(th['green']), 'sand': hexcol(th['sand']), 'water': hexcol('#6a9a6a')}
        for k in SURF: me.materials.append(mat('M_' + k.capitalize(), cols[k], .55 if k in ('green', 'fringe') else .9))
    for j in range(ny - 1):
        for i in range(nx - 1):
            a = j * nx + i; f = bm.faces.new((vs[a], vs[a + 1], vs[a + nx + 1], vs[a + nx])); f.smooth = True
            if not textured:
                c = [S[a], S[a + 1], S[a + nx], S[a + nx + 1]]; f.material_index = max(set(c), key=c.count)
    if textured:
        for f in bm.faces:
            for l in f.loops:
                x, y = l.vert.co.x / YD, l.vert.co.y / YD
                l[uvl].uv = ((x - tr['x0']) / tr['wYd'], 1 - (tr['y1'] - y) / tr['hYd'])  # Blender UV origin is bottom-left
    bm.to_mesh(me); bm.free()
    terr = link(bpy.data.objects.new('Terrain', me))
    bpy.context.view_layer.objects.active = terr
    dm = terr.modifiers.new('dec', 'DECIMATE'); dm.decimate_type = 'COLLAPSE'; dm.ratio = 0.35; dm.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier='dec')
    # ---- water: one sheet per pond at its surface level, clipped to water cells ----
    if h['water']:
        wm = mat('M_Water', hexcol(th['water']), .05, 0, .85); me2 = bpy.data.meshes.new('Water'); bm = bmesh.new(); vm = {}
        lvl = (max(h['water']) - .1) * YD
        for j in range(ny - 1):
            for i in range(nx - 1):
                a = j * nx + i
                if S[a] != 6 and S[a + 1] != 6 and S[a + nx] != 6 and S[a + nx + 1] != 6: continue
                quad = []
                for (ii, jj) in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                    if (ii, jj) not in vm: vm[(ii, jj)] = bm.verts.new(((x0 + ii * st) * YD, (y0 + jj * st) * YD, lvl))
                    quad.append(vm[(ii, jj)])
                bm.faces.new(quad)
        bm.to_mesh(me2); bm.free(); me2.materials.append(wm); link(bpy.data.objects.new('Water', me2))
    # ---- trees ----
    conifer = h.get('kind') == 'pine'
    bark = mat('M_Bark', hexcol('#5a4030'), .95); leaf = mat('M_Leaves', hexcol('#2a5e34' if conifer else '#3d7a3a'), .85)
    rnd = random.Random(h['n'] * 7)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.16, depth=1, location=(0, 0, .5)); trunk = bpy.context.object; trunk.data.materials.append(bark)
    parts = []
    if conifer:  # stacked cones, unit height
        for k, (z, r, d) in enumerate(((.22, .5, .45), (.45, .4, .4), (.66, .28, .34))):
            bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=r, radius2=0, depth=d, location=(0, 0, z + d / 2)); parts.append(bpy.context.object)
    else:  # three overlapping blobs, unit size
        for (x, y, z, r) in ((0, 0, .7, .3), (.17, .09, .6, .24), (-.16, -.11, .63, .25)):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(0, 0, 0)); o = bpy.context.object
            for v in o.data.vertices: v.co = Vector((x + v.co.x * r * .9, y + v.co.y * r * .9, z + v.co.z * r * 1.1)) * (1 + (rnd.random() - .5) * .12)
            parts.append(o)
    crown = join_meshes(parts, 'Crown'); crown.data.materials.clear(); crown.data.materials.append(leaf)
    if not conifer: bpy.ops.object.shade_smooth()
    proto_t, proto_c = trunk.data, crown.data; bpy.data.objects.remove(trunk); bpy.data.objects.remove(crown)
    trees = bpy.data.collections.new('Trees'); bpy.context.scene.collection.children.link(trees)
    pine_bark = mat('M_PineBark', hexcol('#3b2d22'), .95); pine_needles = mat('M_PineNeedles', hexcol('#2c4a24'), .82)
    pines = [make_pine(h['n'] * 31 + v * 7, pine_bark, pine_needles, 'Pine%d' % v) for v in range(3)]
    for k, (tx, ty, r, ht) in enumerate(h['trees']):
        z = hat(tx, ty) * YD - .1; hm = ht * YD; rot = rnd.random() * 6.28
        if rnd.random() < 0.7:
            # pine: 25-45% taller than the broadleaf it replaces, crown about as wide as the game's tree radius
            p = bpy.data.objects.new(f'Pine_{k}', pines[k % 3]); p.location = (tx * YD, ty * YD, z)
            hp = hm * (1.25 + rnd.random() * .2); wp = r * YD * 5.2
            p.scale = (wp, wp, hp); p.rotation_euler[2] = rot; link(p, trees); continue
        t = bpy.data.objects.new(f'Trunk_{k}', proto_t); t.location = (tx * YD, ty * YD, z); t.scale = (1 + r * .12, 1 + r * .12, hm * (.3 if conifer else .5)); link(t, trees)
        c = bpy.data.objects.new(f'Crown_{k}', proto_c); c.location = (tx * YD, ty * YD, z)
        c.scale = ((r * YD * 1.9,) * 2 + (hm,)) if conifer else (r * YD * 3.2, r * YD * 3.2, hm)
        c.rotation_euler[2] = rot; link(c, trees)
    # ---- flag, cup, tee markers ----
    px, py = h['pin']; pz = hat(px, py) * YD
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=.012, depth=2.3, location=(px * YD, py * YD, pz + 1.15)); pole = bpy.context.object; pole.name = 'FlagPole'; pole.data.materials.append(mat('M_Pole', (1, 1, 1, 1), .4))
    bpy.ops.mesh.primitive_plane_add(size=1, location=(px * YD + .3, py * YD, pz + 2.05)); fl = bpy.context.object; fl.name = 'Flag'; fl.scale = (.6, 1, .4); fl.rotation_euler[0] = math.pi / 2; fl.data.materials.append(mat('M_Flag', hexcol('#e33b2e'), .7))
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.054, depth=.1, location=(px * YD, py * YD, pz - .04)); cup = bpy.context.object; cup.name = 'Cup'; cup.data.materials.append(mat('M_Cup', (.05, .05, .05, 1), .9))
    # tee markers 4 yd either side, 1 yd ahead, square to the line to the first fairway point (the pin as a fallback)
    dx, dy = px, py; l = math.hypot(dx, dy) or 1; fx, fy = dx / l, dy / l; rx, ry = fy, -fx
    tmk = mat('M_TeeMarker', hexcol('#2f6fd6'), .5)
    for s in (-1, 1):
        x, y = rx * 4 * s + fx, ry * 4 * s + fy
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=.09, location=(x * YD, y * YD, hat(x, y) * YD + .07)); o = bpy.context.object; o.name = 'TeeMarker_%d' % (s + 1); o.data.materials.append(tmk)
    for name, loc in (('TeeMarker', (0, 0, hat(0, 0) * YD)), ('PinMarker', (px * YD, py * YD, pz))):
        e = bpy.data.objects.new(name, None); e.location = loc; link(e)
    out = f"{outdir}/PSG_Hole{h['n']}.glb"
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_apply=True, export_extras=True)
    print('wrote', out, os.path.getsize(out) // 1024, 'KB')

# hole list for the Unreal level script (tee and pin in metres, Blender axes)
info = {'units': 'metres, Blender axes (x right, y toward the green, z up)',
        'holes': [{'n': h['n'], 'par': h['par'], 'yards': h['len'], 'tee': [0, 0, (h['tee'][2] if 'tee' in h else 0) * YD],
                   'pin': [h['pin'][0] * YD, h['pin'][1] * YD, 0]} for h in holes]}
for h, e in zip(holes, info['holes']):
    nx, ny, x0, y0, st, H = h['nx'], h['ny'], h['x0'], h['y0'], h['st'], h['h']
    i = min(nx - 1, max(0, round((h['pin'][0] - x0) / st))); j = min(ny - 1, max(0, round((h['pin'][1] - y0) / st)))
    e['pin'][2] = H[j * nx + i] * YD
json.dump(info, open(os.path.join(outdir, 'holes.json'), 'w'), indent=1)
print('holes.json', len(info['holes']))
