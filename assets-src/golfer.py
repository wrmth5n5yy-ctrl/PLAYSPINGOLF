# PLAYSPINGOLF golfer: a stylised, rigged player and a set of clubs, built in Blender (5.x) and exported to
# public/assets/golfer.glb. The game poses the skeleton itself every frame (engine/src/golfer.js): the swing is
# solved from the shot (backswing length, tempo, face, path, strike, lie), so no baked animation is exported.
# Run:  python golfer.py  (with the `bpy` module)  or  blender --background --python golfer.py
#
# Units are metres (the game scales the golfer to yards). Blender: +Z up, the golfer faces -Y, his left is +X.
# In glTF (Y-up) that is: faces +Z, left = +X, up = +Y. The rest pose has the arms hanging, each fist closed round
# an imaginary grip that runs forward and down, 30 degrees off the forearm line (GRIP, GDIR below).
# Materials named tint_* / hat_* are recoloured or toggled in the game (outfit, skin tone, glove, hat style).
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'golfer.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
V = Vector

# ---------------- skeleton (rest pose) ----------------
HIP_Z = 0.98
J = {
    'hips': (V((0, 0, HIP_Z)), V((0, 0, 1.08)), None),
    'spine': (V((0, 0, 1.08)), V((0, 0, 1.25)), 'hips'),
    'chest': (V((0, 0, 1.25)), V((0, 0, 1.46)), 'spine'),
    'neck': (V((0, 0, 1.46)), V((0, 0, 1.57)), 'chest'),
    'head': (V((0, 0, 1.57)), V((0, 0, 1.80)), 'neck'),
}
for s, n in ((1, 'L'), (-1, 'R')):
    J['upperarm_' + n] = (V((s * 0.195, 0.0, 1.425)), V((s * 0.225, 0.02, 1.14)), 'chest')
    J['forearm_' + n] = (V((s * 0.225, 0.02, 1.14)), V((s * 0.235, 0.0, 0.895)), 'upperarm_' + n)
    J['hand_' + n] = (V((s * 0.235, 0.0, 0.895)), V((s * 0.235, -0.005, 0.80)), 'forearm_' + n)
    J['thigh_' + n] = (V((s * 0.095, 0.0, 0.93)), V((s * 0.105, -0.012, 0.51)), 'hips')
    J['shin_' + n] = (V((s * 0.105, -0.012, 0.51)), V((s * 0.115, 0.0, 0.095)), 'thigh_' + n)
    J['foot_' + n] = (V((s * 0.115, 0.0, 0.095)), V((s * 0.118, -0.15, 0.03)), 'shin_' + n)
# grip line through each fist: point and direction (forward and down, 30 degrees off the forearm line)
GRIP = {'L': V((0.235, -0.005, 0.835)), 'R': V((-0.235, -0.005, 0.835))}
GDIR = V((0, -0.5, -0.866))

# ---------------- materials ----------------
def mat(name, rgb, rough=0.75, metal=0.0, double=False):
    if name in bpy.data.materials: return bpy.data.materials[name]
    M = bpy.data.materials.new(name); M.use_nodes = True
    b = M.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    M.use_backface_culling = not double
    return M
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
M = {
    'skin': mat('tint_skin', srgb('#d6a184'), 0.6),
    'hair': mat('tint_hair', srgb('#4a3322'), 0.85),
    'polo': mat('tint_polo', srgb('#dfe5e8'), 0.85),
    'polo2': mat('tint_polo2', srgb('#b8c2c8'), 0.85),
    'pants': mat('tint_pants', srgb('#59707e'), 0.85),
    'pantslow': mat('tint_pantslow', srgb('#59707e'), 0.85),
    'belt': mat('belt', srgb('#2a2522'), 0.5),
    'buckle': mat('buckle', srgb('#c9ccd0'), 0.3, 1.0),
    'shoes': mat('tint_shoes', srgb('#e8ebee'), 0.55),
    'sole': mat('tint_sole', srgb('#f6f6f4'), 0.7),
    'glove': mat('tint_glove', srgb('#d6a184'), 0.6),
    'eye': mat('eye', srgb('#1f1a17'), 0.3),
    'brow': mat('tint_brow', srgb('#4a3322'), 0.9),
    'cap': mat('hat_cap', srgb('#1d3557'), 0.8, double=True),
    'visor': mat('hat_visor', srgb('#f4f1ea'), 0.8, double=True),
    'bucket': mat('hat_bucket', srgb('#8aa57a'), 0.85, double=True),
    'hat2': mat('tint_hat2', srgb('#ffffff'), 0.8),
}

# ---------------- mesh helpers ----------------
parts = []  # (object, candidate bones {name: influence}) ; influence < 1 = weaker
def new_obj(name, bm):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def tube(name, pts, rad, material, bones, seg=18, cap0=True, cap1=True, ref=V((0, -1, 0)), capk=4):
    """Rings of elliptical cross-section along pts (rad = [(rx, ry)]); rounded caps; rx runs along `side`, ry along `ref`."""
    pts = [V(p) for p in pts]; n = len(pts)
    frames = []
    for i in range(n):
        t = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        f = (ref - t * ref.dot(t)).normalized(); s = t.cross(f)
        frames.append((t, s, f))
    rings = []
    def ring(c, s, f, rx, ry): return [c + s * rx * math.cos(2 * math.pi * k / seg) + f * ry * math.sin(2 * math.pi * k / seg) for k in range(seg)]
    if cap0:
        t, s, f = frames[0]; rx, ry = rad[0]; r = (rx + ry) / 2
        for k in range(capk, 0, -1):
            a = k / (capk + 1) * math.pi / 2
            rings.append(ring(pts[0] - t * r * math.sin(a), s, f, rx * math.cos(a), ry * math.cos(a)))
    for i in range(n):
        t, s, f = frames[i]; rings.append(ring(pts[i], s, f, *rad[i]))
    if cap1:
        t, s, f = frames[-1]; rx, ry = rad[-1]; r = (rx + ry) / 2
        for k in range(1, capk + 1):
            a = k / (capk + 1) * math.pi / 2
            rings.append(ring(pts[-1] + t * r * math.sin(a), s, f, rx * math.cos(a), ry * math.cos(a)))
    bm = bmesh.new(); R = [[bm.verts.new(p) for p in rg] for rg in rings]
    for a, b in zip(R, R[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if cap0:
        t = frames[0][0]; r = sum(rad[0]) / 2; p = bm.verts.new(pts[0] - t * r)
        for k in range(seg): bm.faces.new((R[0][(k + 1) % seg], R[0][k], p))
    if cap1:
        t = frames[-1][0]; r = sum(rad[-1]) / 2; p = bm.verts.new(pts[-1] + t * r)
        for k in range(seg): bm.faces.new((R[-1][k], R[-1][(k + 1) % seg], p))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = new_obj(name, bm); o.data.materials.append(material); parts.append((o, bones)); return o

def ellipsoid(name, c, r, material, bones, seg=24, rings=14, keep=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1.0)
    for v in bm.verts: v.co = V((c[0] + v.co.x * r[0], c[1] + v.co.y * r[1], c[2] + v.co.z * r[2]))
    if keep:
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
    o = new_obj(name, bm); o.data.materials.append(material); parts.append((o, bones)); return o

def rbox(name, c, size, material, bones, bevel=0.3, rot=None):
    """Rounded box: a cube pushed toward a superellipsoid."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=4, use_grid_fill=True)
    for v in bm.verts:
        p = v.co; s = V((p.x, p.y, p.z)); n = s.normalized()
        q = s.lerp(n * 1.0, bevel)  # bevel 0 = box, 1 = sphere
        v.co = V((q.x * size[0], q.y * size[1], q.z * size[2]))
        if rot: v.co = rot @ v.co
        v.co += V(c)
    o = new_obj(name, bm); o.data.materials.append(material); parts.append((o, bones)); return o

def torus(name, c, R_, r_, material, bones, sy=1.0, seg=24, segm=8):
    bm = bmesh.new(); vs = []
    for i in range(seg):
        a = 2 * math.pi * i / seg; ring = []
        for j in range(segm):
            b = 2 * math.pi * j / segm
            ring.append(bm.verts.new(V((c[0] + (R_ + r_ * math.cos(b)) * math.cos(a), c[1] + (R_ + r_ * math.cos(b)) * math.sin(a) * sy, c[2] + r_ * math.sin(b)))))
        vs.append(ring)
    for i in range(seg):
        for j in range(segm):
            a, b = vs[i], vs[(i + 1) % seg]; bm.faces.new((a[j], b[j], b[(j + 1) % segm], a[(j + 1) % segm]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = new_obj(name, bm); o.data.materials.append(material); parts.append((o, bones)); return o

# ---------------- body ----------------
B = lambda *n: {k: 1.0 for k in n}
# legs and shoes
for s, n in ((1, 'L'), (-1, 'R')):
    H, K, A = J['thigh_' + n][0], J['shin_' + n][0], J['foot_' + n][0]
    tube('thigh_' + n, [H + V((0, 0, 0.03)), (H + K) / 2, K], [(0.083, 0.083), (0.072, 0.074), (0.062, 0.064)], M['pants'],
         {'hips': 0.7, 'thigh_' + n: 1, 'shin_' + n: 1}, cap0=True, cap1=True)
    tube('shin_' + n, [K, (K + A) / 2 + V((0, 0.01, 0)), A + V((0, 0, 0.03))], [(0.05, 0.052), (0.046, 0.05), (0.036, 0.038)], M['skin'],
         {'thigh_' + n: 1, 'shin_' + n: 1, 'foot_' + n: 0.6})
    tube('pantslow_' + n, [K, (K + A) / 2, A + V((0, 0.004, 0.035))], [(0.061, 0.063), (0.056, 0.058), (0.053, 0.056)], M['pantslow'],
         {'thigh_' + n: 1, 'shin_' + n: 1}, cap1=False)
    # shoe: a tube along the foot, flattened on the sole
    x = s * 0.118
    sh = tube('shoe_' + n, [(x, 0.075, 0.05), (x, 0.0, 0.052), (x, -0.1, 0.044), (x, -0.165, 0.034)],
              [(0.046, 0.05), (0.052, 0.055), (0.05, 0.044), (0.038, 0.03)], M['shoes'], B('foot_' + n), ref=V((0, 0, 1)))
    sh.data.materials.append(M['sole'])
    for v in sh.data.vertices:
        if v.co.z < 0.006: v.co.z = 0.006
    for p in sh.data.polygons:
        if p.center.z < 0.016: p.material_index = 1
# pelvis, belt, torso, collar, neck
tube('pelvis', [(0, 0, 0.83), (0, 0.0, 0.9), (0, 0, 0.995)], [(0.15, 0.1), (0.163, 0.11), (0.158, 0.108)], M['pants'],
     {'hips': 1.0, 'thigh_L': 0.8, 'thigh_R': 0.8}, ref=V((0, -1, 0)), cap1=False, capk=3)
tube('belt', [(0, 0, 0.972), (0, 0, 1.0)], [(0.163, 0.112), (0.163, 0.112)], M['belt'], B('hips'), cap0=False, cap1=False)
rbox('buckle', (0, -0.113, 0.986), (0.022, 0.006, 0.014), M['buckle'], B('hips'), bevel=0.2)
tube('torso', [(0, 0, 0.99), (0, 0, 1.07), (0, 0, 1.18), (0, 0, 1.3), (0, 0, 1.4), (0, 0, 1.46), (0, 0, 1.5)],
     [(0.157, 0.107), (0.162, 0.112), (0.17, 0.12), (0.184, 0.126), (0.19, 0.121), (0.17, 0.106), (0.1, 0.08)], M['polo'],
     {'hips': 1, 'spine': 1, 'chest': 1, 'upperarm_L': 0.35, 'upperarm_R': 0.35}, cap0=False, cap1=True, capk=3)
torus('collar', (0, 0.004, 1.5), 0.068, 0.017, M['polo2'], {'chest': 1, 'neck': 0.6}, sy=0.92)
tube('neck', [(0, 0.008, 1.44), (0, 0.006, 1.52), (0, 0.004, 1.6)], [(0.052, 0.05), (0.05, 0.048), (0.05, 0.048)], M['skin'],
     {'chest': 1, 'neck': 1, 'head': 0.8})
# head
HC = V((0, -0.004, 1.665))
ellipsoid('head', HC, (0.098, 0.108, 0.12), M['skin'], B('head'))
ellipsoid('jaw', HC + V((0, -0.022, -0.05)), (0.08, 0.085, 0.07), M['skin'], B('head'))
ellipsoid('nose', HC + V((0, -0.106, -0.012)), (0.016, 0.018, 0.024), M['skin'], B('head'), seg=12, rings=8)
for s in (1, -1):
    ellipsoid('ear', HC + V((s * 0.097, 0.004, -0.004)), (0.014, 0.024, 0.032), M['skin'], B('head'), seg=12, rings=8)
    ellipsoid('eye', HC + V((s * 0.036, -0.093, 0.018)), (0.012, 0.009, 0.014), M['eye'], B('head'), seg=12, rings=8)
    rbox('brow', HC + V((s * 0.038, -0.098, 0.045)), (0.022, 0.007, 0.006), M['brow'], B('head'), bevel=0.5)
ellipsoid('hair', HC + V((0, 0.012, 0.022)), (0.104, 0.114, 0.112), M['hair'], B('head'),
          keep=lambda c: c.z > HC.z + 0.055 or (c.y > HC.y + 0.02 and c.z > HC.z - 0.06) or (abs(c.x) > 0.085 and c.y > HC.y - 0.035 and c.z > HC.z - 0.01))
# hats (one shown at a time)
def brim(name, material, c, w, d, tilt, thick=0.01):
    rb = rbox(name, c, (w, d, thick), material, B('head'), bevel=0.55, rot=Matrix.Rotation(math.radians(tilt), 3, 'X'))
    return rb
ellipsoid('cap', HC + V((0, 0.006, 0.042)), (0.112, 0.12, 0.092), M['cap'], B('head'), keep=lambda c: c.z > HC.z + 0.034)
brim('cap_brim', M['cap'], HC + V((0, -0.135, 0.04)), 0.09, 0.068, -10)
ellipsoid('cap_button', HC + V((0, 0.006, 0.133)), (0.013, 0.013, 0.008), M['hat2'], B('head'), seg=10, rings=6)
tube('visor_band', [HC + V((0, 0, 0.03)), HC + V((0, 0, 0.065))], [(0.106, 0.116), (0.105, 0.115)], M['visor'], B('head'), cap0=False, cap1=False, ref=V((0, -1, 0)), seg=24)
brim('visor_brim', M['visor'], HC + V((0, -0.135, 0.04)), 0.09, 0.068, -10)
ellipsoid('bucket', HC + V((0, 0.004, 0.035)), (0.114, 0.122, 0.1), M['bucket'], B('head'), keep=lambda c: c.z > HC.z + 0.022)
tube('bucket_brim', [HC + V((0, 0, 0.03)), HC + V((0, 0, -0.005))], [(0.118, 0.126), (0.165, 0.172)], M['bucket'], B('head'), cap0=False, cap1=False, seg=28)
tube('bucket_band', [HC + V((0, 0, 0.03)), HC + V((0, 0, 0.05))], [(0.116, 0.124), (0.114, 0.122)], M['hat2'], B('head'), cap0=False, cap1=False, seg=28)
# arms, sleeves, fists
for s, n in ((1, 'L'), (-1, 'R')):
    S_, E, W = J['upperarm_' + n][0], J['forearm_' + n][0], J['hand_' + n][0]
    up = (E - S_).normalized()
    tube('sleeve_' + n, [S_ + V((-s * 0.025, 0, -0.005)), S_ + up * 0.1, S_ + up * 0.15], [(0.06, 0.064), (0.06, 0.06), (0.058, 0.058)], M['polo'],
         {'chest': 0.8, 'upperarm_' + n: 1}, ref=V((0, -1, 0)))
    tube('upperarm_' + n, [S_ + V((0, 0, -0.02)), (S_ + E) / 2, E], [(0.05, 0.052), (0.046, 0.048), (0.042, 0.042)], M['skin'],
         {'chest': 0.5, 'upperarm_' + n: 1, 'forearm_' + n: 1})
    tube('forearm_' + n, [E, E + (W - E) * 0.4, W], [(0.042, 0.042), (0.041, 0.039), (0.03, 0.026)], M['skin'],
         {'upperarm_' + n: 1, 'forearm_' + n: 1, 'hand_' + n: 0.7})
    hm = M['glove'] if n == 'L' else M['skin']
    G = GRIP[n]
    # fist wrapped round the grip line (along -Y): back of the hand faces outward (+X on the left hand)
    rbox('fist_' + n, G + V((s * 0.007, 0.004, 0.004)), (0.027, 0.04, 0.046), hm, B('hand_' + n), bevel=0.55)
    rbox('palm_' + n, W + V((s * 0.002, 0.0, -0.026)), (0.024, 0.033, 0.03), hm, B('hand_' + n), bevel=0.5)
    t0 = G + V((-s * 0.014, -0.012, 0.03)); tube('thumb_' + n, [t0, t0 + GDIR * 0.04], [(0.011, 0.011), (0.009, 0.009)], hm, B('hand_' + n), seg=10, capk=2)

# ---------------- armature + skin weights ----------------
arm_data = bpy.data.armatures.new('Rig'); rig = bpy.data.objects.new('Rig', arm_data); bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
eb = {}
for name, (h, t, p) in J.items():
    b = arm_data.edit_bones.new(name); b.head = h; b.tail = t; eb[name] = b
for name, (h, t, p) in J.items():
    if p: eb[name].parent = eb[p]; eb[name].use_connect = False
bpy.ops.object.mode_set(mode='OBJECT')

def seg_dist(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared)); return (p - (a + ab * t)).length
for o, bones in parts:
    for bn in J: o.vertex_groups.new(name=bn)
    for v in o.data.vertices:
        p = o.matrix_world @ v.co
        ws = []
        for bn, infl in bones.items():
            h, t, _ = J[bn]; d = seg_dist(p, h, t) / max(0.05, infl)
            ws.append((1.0 / (d + 0.012) ** 5, bn))
        ws.sort(reverse=True); ws = ws[:3]; tot = sum(w for w, _ in ws)
        for w, bn in ws:
            if w / tot > 0.02: o.vertex_groups[bn].add([v.index], w / tot, 'REPLACE')
# one skinned mesh (one primitive per material)
bpy.ops.object.select_all(action='DESELECT')
for o, _ in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0][0]; bpy.ops.object.join()
body = bpy.context.view_layer.objects.active; body.name = 'Golfer'; body.data.name = 'Golfer'
bpy.ops.object.shade_smooth()
body.parent = rig; md = body.modifiers.new('rig', 'ARMATURE'); md.object = rig

# ---------------- clubs ----------------
# Shaft: unit length from the butt (origin) down -Z; the game scales it to the club's length. Heads: origin at the top of
# the hosel, shaft line +Z, face toward +Y, toe toward +X (glTF: shaft +Y, face -Z, toe +X), sole at the club's lie angle.
cm = {'shaft': mat('club_shaft', srgb('#c7ccd2'), 0.25, 1.0), 'grip': mat('club_grip', srgb('#1e1f22'), 0.8),
      'chrome': mat('club_chrome', srgb('#d4d8dc'), 0.2, 1.0), 'crown': mat('club_crown', srgb('#17181b'), 0.35, 0.3),
      'face': mat('club_face', srgb('#9ea4aa'), 0.35, 1.0), 'putter': mat('club_putterhead', srgb('#2b2d31'), 0.4, 0.6)}
def solo(o, name):
    parts.clear(); o.name = name; o.data.name = name
    o.vertex_groups.clear(); return o
sh = tube('club_shaft', [(0, 0, -0.24), (0, 0, -1.0)], [(0.0062, 0.0062), (0.0045, 0.0045)], cm['shaft'], {}, seg=10, cap0=False, cap1=True, capk=1); solo(sh, 'club_shaft')
gp = tube('club_grip', [(0, 0, 0.0), (0, 0, -0.27)], [(0.0118, 0.0118), (0.0082, 0.0082)], cm['grip'], {}, seg=12, capk=2); solo(gp, 'club_grip')
LIE = [60]
def head(name, lie, build):
    LIE[0] = lie; objs = build(); bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active
    # ground frame: sole on z = 0, hosel top at H, shaft rising toward the heel (-X) at the lie angle
    d = V((-math.cos(math.radians(lie)), 0, math.sin(math.radians(lie)))); Ht = V((0, 0, 0)) + d * 0.06
    rot = d.rotation_difference(V((0, 0, 1))).to_matrix().to_4x4()
    o.data.transform(Matrix.Translation(-Ht)); o.data.transform(rot)
    solo(o, name); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35)); return o
def hosel(r=0.0075):
    d = V((-math.cos(math.radians(LIE[0])), 0, math.sin(math.radians(LIE[0]))))
    return tube('hz', [V((0.004, 0, 0.012)), d * 0.062], [(r, r), (r * 0.85, r * 0.85)], cm['chrome'], {}, seg=10, capk=2)
def wood(sc):
    def b():
        o = ellipsoid('w', (0.058 * sc, -0.022 * sc, 0.03 * sc), (0.06 * sc, 0.052 * sc, 0.031 * sc), cm['crown'], {})
        o.data.materials.append(cm['face'])
        for v in o.data.vertices:
            if v.co.y > 0.022 * sc: v.co.y = 0.022 * sc
            if v.co.z < 0.002: v.co.z = 0.002
        for p in o.data.polygons:
            if p.center.y > 0.02 * sc: p.material_index = 1
        return [o, hosel()]
    return b
def blade(w_, h_, loft, toe_up=0.012):
    def b():
        rot = Matrix.Rotation(math.radians(loft), 3, 'X')
        o = rbox('i', (0.045, 0.0, 0.026), (w_, 0.011, h_), cm['chrome'], {}, bevel=0.35, rot=rot)
        for v in o.data.vertices:
            v.co.z += max(0.0, v.co.x - 0.03) * toe_up / 0.04
            if v.co.z < 0.002: v.co.z = 0.002
        return [o, hosel()]
    return b
def putter():
    o = rbox('p', (0.055, -0.006, 0.014), (0.052, 0.013, 0.0135), cm['putter'], {}, bevel=0.3)
    return [o, hosel(0.0065)]
head('head_driver', 56, wood(1.0)); head('head_wood', 57, wood(0.82))
head('head_iron', 61, blade(0.037, 0.021, 24)); head('head_wedge', 63, blade(0.039, 0.026, 48, 0.016))
head('head_putter', 70, putter)

bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True, export_materials='EXPORT', export_skins=True,
                          export_animations=False, export_apply=False)
print('GOLFER', OUT, os.path.getsize(OUT), {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'})
