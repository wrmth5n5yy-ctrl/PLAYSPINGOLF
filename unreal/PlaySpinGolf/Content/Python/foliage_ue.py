# PlaySpin Golf foliage in Unreal: grass clumps, tufts, bushes and broadleaf trees from Import/Foliage/PSG_Foliage.glb
# (made by unreal/blender/foliage.py), placed with the per-hole lists in Import/Foliage/PSG_Hole<n>_foliage.json
# (unreal/blender/make_scatter.py).
#   - one foliage material: two-sided foliage shading (sunlight glows through blades and leaves when backlit, as in the
#     golden-hour reference), vertex-colour ambient occlusion, dry grass tips, and a gentle wind sway
#   - each hole gets one actor 'PSG_Foliage' holding instanced components (cheap to draw, culled by distance)
#   - the old blobby broadleaf trees (Crown_/Trunk_ actors) are replaced by the new oaks at the same spots and heights
# Run in the editor: py import importlib, foliage_ue; importlib.reload(foliage_ue); foliage_ue.apply_all()
import os, json, unreal

EAL, ELL = unreal.EditorAssetLibrary, unreal.EditorLevelLibrary
MEL = unreal.MaterialEditingLibrary
PROJECT = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
SRC = os.path.join(PROJECT, 'Import', 'Foliage')
DIR = '/Game/PSG/Foliage'

def log(m): unreal.log('PlaySpin Golf foliage: ' + m)

def set_prop(obj, name, value):
    try: obj.set_editor_property(name, value); return True
    except Exception as e: log('could not set %s.%s: %s' % (obj.get_name(), name, e)); return False

# ---------- meshes ----------
NAMES = ['Grass_Rough_A', 'Grass_Rough_B', 'Grass_Tuft', 'Bush_A', 'Bush_B', 'Bush_C', 'Oak_A', 'Oak_B']

def import_meshes(reimport):
    found = {}
    def scan():
        for p in EAL.list_assets(DIR, recursive=True, include_folder=False):
            a = EAL.load_asset(p)
            if isinstance(a, unreal.StaticMesh):
                for n in NAMES:
                    if a.get_name() == n or a.get_name().endswith('_' + n) or a.get_name().startswith(n): found.setdefault(n, a)
    if not reimport and EAL.does_directory_exist(DIR): scan()
    if len(found) < len(NAMES):
        if EAL.does_directory_exist(DIR): EAL.delete_directory(DIR)
        task = unreal.AssetImportTask()
        for k, v in (('filename', os.path.join(SRC, 'PSG_Foliage.glb')), ('destination_path', DIR), ('automated', True), ('save', True)):
            task.set_editor_property(k, v)
        unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
        found.clear(); scan()
    log('meshes: ' + ', '.join(sorted(found)))
    return found

# ---------- material ----------
COLOR = r'''
float ao = VC.r, tip = VC.b;
float3 c = Tint * lerp(0.55, 1.0, ao);
c = lerp(c, TipTint, saturate(tip * 1.3));
float v = frac(sin(dot(floor(WP.xy / 400.0), float2(12.9898, 78.233))) * 43758.5453);   // patch-to-patch variation
return c * (0.85 + 0.3 * v);
'''
WIND = r'''
float s = sin(T * 1.7 + WP.x * 0.004 + WP.y * 0.003) + 0.5 * sin(T * 3.3 + WP.x * 0.013 - WP.y * 0.009);
return float3(s * Amp * VC.g, s * 0.6 * Amp * VC.g, 0);
'''

def custom(mat, code, inputs, out_type, x, y, desc):
    node = MEL.create_material_expression(mat, unreal.MaterialExpressionCustom, x, y)
    node.set_editor_property('code', code); node.set_editor_property('description', desc)
    node.set_editor_property('output_type', out_type)
    ins = []
    for n in inputs:
        ci = unreal.CustomInput(); ci.set_editor_property('input_name', n); ins.append(ci)
    node.set_editor_property('inputs', ins)
    return node

def master():
    path = DIR + '_Mat/M_PSG_Foliage'
    if EAL.does_asset_exist(path): EAL.delete_asset(path)
    mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset('M_PSG_Foliage', DIR + '_Mat', unreal.Material, unreal.MaterialFactoryNew())
    sm = [getattr(unreal.MaterialShadingModel, n) for n in ('MSM_TWO_SIDED_FOLIAGE', 'MSM_TWOSIDED_FOLIAGE', 'MSM_SUBSURFACE') if hasattr(unreal.MaterialShadingModel, n)]
    if sm: set_prop(mat, 'shading_model', sm[0])
    set_prop(mat, 'two_sided', True)
    E = lambda cls, x, y: MEL.create_material_expression(mat, cls, x, y)
    C = MEL.connect_material_expressions
    vc = E(unreal.MaterialExpressionVertexColor, -1200, 0)
    wp = E(unreal.MaterialExpressionWorldPosition, -1200, 200)
    tm = E(unreal.MaterialExpressionTime, -1200, 350)
    def vparam(name, val, y):
        p = E(unreal.MaterialExpressionVectorParameter, -1200, y)
        p.set_editor_property('parameter_name', name); p.set_editor_property('default_value', unreal.LinearColor(*val)); return p
    tint = vparam('Tint', (0.05, 0.14, 0.03, 1), -400); tip = vparam('TipTint', (0.16, 0.15, 0.06, 1), -250)
    sss = vparam('Glow', (0.12, 0.22, 0.03, 1), -100)
    amp = E(unreal.MaterialExpressionScalarParameter, -1200, 480); amp.set_editor_property('parameter_name', 'Wind'); amp.set_editor_property('default_value', 3.0)
    rgh = E(unreal.MaterialExpressionScalarParameter, -1200, 560); rgh.set_editor_property('parameter_name', 'Roughness'); rgh.set_editor_property('default_value', 0.62)
    col = custom(mat, COLOR, ['VC', 'Tint', 'TipTint', 'WP'], unreal.CustomMaterialOutputType.CMOT_FLOAT3, -700, -300, 'Foliage colour')
    C(vc, '', col, 'VC'); C(tint, '', col, 'Tint'); C(tip, '', col, 'TipTint'); C(wp, '', col, 'WP')
    MEL.connect_material_property(col, '', unreal.MaterialProperty.MP_BASE_COLOR)
    # backlight glow, darker deep inside the clump
    glow = E(unreal.MaterialExpressionMultiply, -500, -100)
    C(sss, '', glow, 'A'); C(vc, 'R', glow, 'B')
    MEL.connect_material_property(glow, '', unreal.MaterialProperty.MP_SUBSURFACE_COLOR)
    MEL.connect_material_property(vc, 'R', unreal.MaterialProperty.MP_AMBIENT_OCCLUSION)
    MEL.connect_material_property(rgh, '', unreal.MaterialProperty.MP_ROUGHNESS)
    wind = custom(mat, WIND, ['T', 'WP', 'VC', 'Amp'], unreal.CustomMaterialOutputType.CMOT_FLOAT3, -700, 300, 'Wind sway')
    C(tm, '', wind, 'T'); C(wp, '', wind, 'WP'); C(vc, '', wind, 'VC'); C(amp, '', wind, 'Amp')
    MEL.connect_material_property(wind, '', unreal.MaterialProperty.MP_WORLD_POSITION_OFFSET)
    for u in ('MATUSAGE_NANITE', 'MATUSAGE_INSTANCED_STATIC_MESHES', 'MATUSAGE_STATIC_LIGHTING'):
        try: MEL.set_material_usage(mat, getattr(unreal.MaterialUsage, u))
        except Exception as e: log('usage %s: %s' % (u, e))
    MEL.recompile_material(mat); EAL.save_loaded_asset(mat)
    return mat

def instance(mat, name, tint, tip, glow, wind, rough):
    path = DIR + '_Mat/' + name
    if EAL.does_asset_exist(path): EAL.delete_asset(path)
    mi = unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, DIR + '_Mat', unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
    MEL.set_material_instance_parent(mi, mat)
    for k, v in (('Tint', tint), ('TipTint', tip), ('Glow', glow)):
        MEL.set_material_instance_vector_parameter_value(mi, k, unreal.LinearColor(*v))
    MEL.set_material_instance_scalar_parameter_value(mi, 'Wind', wind)
    MEL.set_material_instance_scalar_parameter_value(mi, 'Roughness', rough)
    EAL.save_loaded_asset(mi); return mi

def materials(meshes):
    mat = master()
    mis = {'Grass': instance(mat, 'MI_PSG_Grass', (0.028, 0.080, 0.018, 1), (0.10, 0.10, 0.045, 1), (0.05, 0.11, 0.02, 1), 2.5, 0.6),
           'Leaves': instance(mat, 'MI_PSG_Leaves', (0.035, 0.080, 0.020, 1), (0.05, 0.09, 0.02, 1), (0.14, 0.20, 0.03, 1), 4.0, 0.6),
           'Bark': instance(mat, 'MI_PSG_Bark', (0.060, 0.045, 0.032, 1), (0.06, 0.045, 0.032, 1), (0, 0, 0, 1), 0.0, 0.92)}
    for m in meshes.values():
        slots = m.get_editor_property('static_materials')
        for i, s in enumerate(slots):
            nm = str(s.get_editor_property('material_slot_name'))
            for key, mi in mis.items():
                if key.lower() in nm.lower(): m.set_material(i, mi)
        EAL.save_loaded_asset(m)
    log('materials applied')

# ---------- placement ----------
def tf(e):
    x, y, z, yaw, sxy, sz = e
    return unreal.Transform(location=unreal.Vector(x, y, z), rotation=unreal.Rotator(roll=0, pitch=0, yaw=yaw), scale=unreal.Vector(sxy, sxy, sz))

def add_ism(actor, mesh, transforms, cull_end, shadows, collide):
    so = unreal.get_engine_subsystem(unreal.SubobjectDataSubsystem)
    handles = so.k2_gather_subobject_data_for_instance(actor)
    params = unreal.AddNewSubobjectParams(parent_handle=handles[0], new_class=unreal.HierarchicalInstancedStaticMeshComponent, blueprint_context=None)
    h, fail = so.add_new_subobject(params)
    comp = unreal.SubobjectDataBlueprintFunctionLibrary.get_object(unreal.SubobjectDataBlueprintFunctionLibrary.get_data(h))
    comp.set_static_mesh(mesh)
    if cull_end: comp.set_cull_distances(int(cull_end * .7), int(cull_end))
    comp.set_editor_property('cast_shadow', shadows)
    if not collide: comp.set_collision_enabled(unreal.CollisionEnabled.NO_COLLISION)
    comp.add_instances(transforms, False, True)
    return comp

def place_hole(n, meshes):
    level = '/Game/Maps/Hole%d' % n
    data_path = os.path.join(SRC, 'PSG_Hole%d_foliage.json' % n)
    if not EAL.does_asset_exist(level) or not os.path.exists(data_path): log('skip hole %d' % n); return
    unreal.EditorLoadingAndSavingUtils.load_map(level)
    data = json.load(open(data_path))
    oaks = []
    for a in ELL.get_all_level_actors():
        label = a.get_actor_label()
        if label.startswith('PSG_Foliage'): ELL.destroy_actor(a); continue
        if label.startswith('Crown_'):
            s = a.get_actor_scale3d(); l = a.get_actor_location()
            oaks.append([l.x, l.y, l.z, a.get_actor_rotation().yaw, max(s.z, 1.0)])
            ELL.destroy_actor(a)
        elif label.startswith('Trunk_'):
            ELL.destroy_actor(a)
    holder = ELL.spawn_actor_from_class(unreal.StaticMeshActor, unreal.Vector(0, 0, 0))
    holder.set_actor_label('PSG_Foliage')
    def split(entries, keys):
        out = {k: [] for k in keys}
        for i, e in enumerate(entries): out[keys[i % len(keys)]].append(tf(e))
        return out
    for k, t in split(data['grass'], ['Grass_Rough_A', 'Grass_Rough_B']).items():
        if t: add_ism(holder, meshes[k], t, 6500, False, False)
    if data['tuft']: add_ism(holder, meshes['Grass_Tuft'], [tf(e) for e in data['tuft']], 11000, False, False)
    for k, t in split(data['bush'], ['Bush_A', 'Bush_B', 'Bush_C']).items():
        if t: add_ism(holder, meshes[k], t, 40000, True, False)
    if oaks:
        # crown scale z is the tree height in metres (mesh is 1 m tall); the oak crown is a little wider than its height
        ot = split([[x, y, z, yaw, h * 1.05, h * 1.05] for (x, y, z, yaw, h) in oaks], ['Oak_A', 'Oak_B'])
        for k, t in ot.items():
            if t: add_ism(holder, meshes[k], t, 0, True, True)
    unreal.EditorLoadingAndSavingUtils.save_map(ELL.get_editor_world(), level)
    log('hole %d: %d grass, %d tufts, %d bushes, %d oaks' % (n, len(data['grass']), len(data['tuft']), len(data['bush']), len(oaks)))

def apply_all(reimport=True, holes=None):
    meshes = import_meshes(reimport)
    if len(meshes) < len(NAMES): log('missing meshes, stopping'); return
    materials(meshes)
    info = json.load(open(os.path.join(PROJECT, 'Import', 'holes.json')))
    for h in info['holes']:
        if holes and h['n'] not in holes: continue
        place_hole(h['n'], meshes)
    unreal.EditorLoadingAndSavingUtils.load_map('/Game/Maps/Hole1')
    log('done')
