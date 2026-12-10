# PLAYSPINGOLF course props, built in Blender (5.x) and exported to public/assets/props.glb.
# Run:  python props.py  (with the `bpy` module)  or  blender --background --python props.py
# Every prop is its own object at the origin, 1 unit = 1 yard, +Z up in Blender (glTF exports Y-up).
# Objects whose material name starts with "tint_" get recoloured in the game (tee marker colours, cart body).
import bpy, bmesh, math, random, os
from mathutils import Vector, noise

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'assets', 'props.glb')
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(name, rgb, rough=0.8, metal=0.0):
    if name in bpy.data.materials: return bpy.data.materials[name]
    M = bpy.data.materials.new(name); M.use_nodes = True
    b = M.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return M

def finish(obj, name, smooth=True, bevel=0.0, segs=2):
    obj.name = name; obj.data.name = name
    if bevel > 0:
        md = obj.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = segs; md.limit_method = 'ANGLE'
        bpy.context.view_layer.objects.active = obj; bpy.ops.object.modifier_apply(modifier='bev')
    if smooth: bpy.ops.object.select_all(action='DESELECT'); obj.select_set(True); bpy.context.view_layer.objects.active = obj; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    return obj

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o

def box(size, loc, material, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md = o.modifiers.new('bev', 'BEVEL'); md.width = bevel; md.segments = 2; bpy.ops.object.modifier_apply(modifier='bev')
    o.data.materials.append(material); return o

def cyl(r, h, loc, material, verts=12, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=loc, rotation=rot); o = bpy.context.object
    o.data.materials.append(material); return o

M_ROCK = [mat('rock_a', (0.16, 0.15, 0.135), 0.92), mat('rock_b', (0.12, 0.115, 0.1), 0.95), mat('rock_c', (0.2, 0.185, 0.16), 0.9)]
M_WOOD = mat('wood', (0.36, 0.22, 0.12), 0.75)
M_WOOD_D = mat('wood_dark', (0.22, 0.14, 0.08), 0.8)
M_METAL = mat('metal', (0.2, 0.21, 0.22), 0.4, 0.8)
M_GREEN = mat('leaf', (0.05, 0.13, 0.04), 0.85)
M_GREEN2 = mat('leaf_light', (0.09, 0.2, 0.05), 0.85)
M_WHITE = mat('tint_body', (0.92, 0.92, 0.9), 0.35)
M_SEAT = mat('seat', (0.08, 0.08, 0.09), 0.6)
M_TIRE = mat('tire', (0.03, 0.03, 0.03), 0.9)
M_TEE = mat('tint_marker', (0.95, 0.95, 0.95), 0.4)
M_SIGN = mat('sign_face', (0.1, 0.25, 0.15), 0.7)
M_TOWEL = mat('towel', (0.85, 0.82, 0.74), 0.95)
M_MULCH = mat('mulch', (0.2, 0.12, 0.07), 1.0)
FLOWERS = [mat('flower_red', (0.75, 0.07, 0.08), 0.7), mat('flower_yellow', (0.95, 0.75, 0.1), 0.7), mat('flower_white', (0.92, 0.92, 0.9), 0.7), mat('flower_purple', (0.45, 0.15, 0.6), 0.7)]

# ---- rocks: displaced icospheres with a flattened base, three shapes ----
def rock(name, seed, sx, sy, sz, material):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
    o = bpy.context.object
    bm = bmesh.new(); bm.from_mesh(o.data); off = Vector((seed * 1.7, seed * 3.1, seed * 0.7))
    for v in bm.verts:
        p = v.co.copy(); d = 1 + 0.38 * noise.noise(p * 1.3 + off) + 0.16 * noise.noise(p * 3.7 + off) + 0.06 * noise.noise(p * 9 + off)
        v.co = Vector((p.x * sx * d, p.y * sy * d, max(-0.15, p.z) * sz * d))
    bm.to_mesh(o.data); bm.free(); o.data.materials.append(material)
    return finish(o, name, smooth=True)  # angle-based smoothing keeps the sharper facets
rock('rock_1', 1, 0.75, 0.55, 0.45, M_ROCK[0]); rock('rock_2', 2, 0.6, 0.6, 0.6, M_ROCK[1]); rock('rock_3', 3, 1.1, 0.7, 0.4, M_ROCK[2])

# ---- shrub: many small leafy lumps in a loose dome ----
parts = []
for k in range(14):
    a = random.random() * math.tau; r = random.random() * 0.55; z = 0.25 + random.random() * 0.55 * (1 - r)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.22 + random.random() * 0.16, location=(math.cos(a) * r, math.sin(a) * r, z))
    o = bpy.context.object
    for v in o.data.vertices: v.co *= 1 + 0.35 * noise.noise(v.co * 6 + Vector((k * 1.3, k, -k)))
    o.data.materials.append(M_GREEN if k % 3 else M_GREEN2); parts.append(o)
finish(join(parts, 'shrub'), 'shrub', smooth=False)

# ---- flower bed: mulch disc with clumps of leaves and coloured blooms ----
parts = []
bpy.ops.mesh.primitive_cylinder_add(radius=1.6, depth=0.06, vertices=24, location=(0, 0, 0.03)); o = bpy.context.object; o.data.materials.append(M_MULCH); parts.append(o)
for k in range(26):
    a = random.random() * math.tau; r = math.sqrt(random.random()) * 1.4; x, y = math.cos(a) * r, math.sin(a) * r
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.16, location=(x, y, 0.14)); o = bpy.context.object; o.scale = (1, 1, 0.8); o.data.materials.append(M_GREEN2); parts.append(o)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.07, location=(x + 0.03, y, 0.27)); o = bpy.context.object; o.data.materials.append(FLOWERS[k % len(FLOWERS)]); parts.append(o)
finish(join(parts, 'flowerbed'), 'flowerbed', smooth=False)

# ---- tee marker: a small rounded block (tinted per tee in the game) ----
o = box((0.16, 0.16, 0.12), (0, 0, 0.06), M_TEE, bevel=0.04); finish(o, 'tee_marker')

# ---- bench: two seat slats, a back rest, iron legs ----
parts = [box((1.6, 0.14, 0.04), (0, -0.09, 0.48), M_WOOD, 0.01), box((1.6, 0.14, 0.04), (0, 0.09, 0.48), M_WOOD, 0.01),
         box((1.6, 0.04, 0.14), (0, 0.22, 0.72), M_WOOD, 0.01), box((1.6, 0.04, 0.12), (0, 0.22, 0.9), M_WOOD, 0.01)]
for sx in (-0.7, 0.7):
    parts += [box((0.05, 0.4, 0.05), (sx, 0, 0.44), M_METAL), box((0.05, 0.05, 0.46), (sx, -0.16, 0.23), M_METAL),
              box((0.05, 0.05, 0.92), (sx, 0.2, 0.46), M_METAL)]
finish(join(parts, 'bench'), 'bench', smooth=False)

# ---- ball washer on a post, with a towel ----
parts = [cyl(0.05, 1.0, (0, 0, 0.5), M_METAL, 10), box((0.22, 0.14, 0.3), (0, 0, 1.08), M_WHITE, 0.03),
         cyl(0.02, 0.3, (0.14, 0, 1.08), M_METAL, 8, (0, math.pi / 2, 0)), box((0.02, 0.18, 0.32), (0.06, 0.1, 0.78), M_TOWEL)]
finish(join(parts, 'ball_washer'), 'ball_washer', smooth=False)

# ---- tee sign: posts and a board; the board's front face is its own object so the game can draw the hole number on it ----
parts = [box((0.08, 0.08, 1.3), (-0.55, 0, 0.65), M_WOOD_D, 0.01), box((0.08, 0.08, 1.3), (0.55, 0, 0.65), M_WOOD_D, 0.01),
         box((1.3, 0.06, 0.8), (0, 0, 1.0), M_WOOD, 0.015)]
finish(join(parts, 'tee_sign'), 'tee_sign', smooth=False)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, -0.035, 1.0), rotation=(math.pi / 2, 0, 0)); o = bpy.context.object; o.scale = (1.18, 0.68, 1)
bpy.ops.object.transform_apply(rotation=True, scale=True); o.data.materials.append(M_SIGN); finish(o, 'tee_sign_face', smooth=False)

# ---- golf cart: body, roof on struts, seat, four wheels ----
parts = [box((1.3, 2.3, 0.45), (0, 0, 0.55), M_WHITE, 0.08), box((1.3, 0.7, 0.35), (0, -0.85, 0.92), M_WHITE, 0.1),
         box((1.1, 0.5, 0.15), (0, 0.15, 0.85), M_SEAT, 0.04), box((1.1, 0.12, 0.55), (0, 0.42, 1.12), M_SEAT, 0.04),
         box((1.35, 1.7, 0.06), (0, 0.15, 2.0), M_WHITE, 0.03), box((1.0, 0.6, 0.35), (0, 0.85, 0.85), M_SEAT, 0.03)]
for sx in (-0.6, 0.6):
    for sy in (-0.55, 0.85): parts.append(box((0.04, 0.04, 1.15), (sx, sy, 1.45), M_METAL))
    for sy in (-0.8, 0.75): parts.append(cyl(0.22, 0.16, (sx * 1.05, sy, 0.22), M_TIRE, 16, (0, math.pi / 2, 0)))
finish(join(parts, 'golf_cart'), 'golf_cart', smooth=False)

# export everything as one binary glTF
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_apply=True, export_yup=True, export_materials='EXPORT')
stats = {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'}
print('PROPS', OUT, os.path.getsize(OUT), stats)
