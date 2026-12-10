# PlaySpin Golf ground: one master material for the course terrain, one instance per hole.
# Replaces the blurry painted ground texture with surfaces drawn from a crisp per-hole surface mask
# (Import/Textures/Masks/T_PSG_Hole<n>_Mask.png: R 1.0 green / 0.5 collar, G fairway/tee, B sand; rough is the rest):
#   green   - dense, darker fine-cut turf with a checkerboard mowing pattern that shows most at low angles, a smooth
#             slightly glossy surface, and a real black cup with a white liner edge at the pin
#   collar  - a ring of slightly longer turf round every green
#   fairway - mown stripes along the hole, lighter than rough
#   rough   - longer, darker, mottled grass with strong blade normals
#   sand    - warm sand with rake grooves
# Run in the editor: py import importlib, ground_material; importlib.reload(ground_material); ground_material.apply_all()
import os, json, unreal

EAL, ELL = unreal.EditorAssetLibrary, unreal.EditorLevelLibrary
MEL = unreal.MaterialEditingLibrary
PROJECT = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
TEX = os.path.join(PROJECT, 'Import', 'Textures')
DIR = '/Game/PSG/Ground'

def log(m): unreal.log('PlaySpin Golf ground: ' + m)

def set_prop(obj, name, value):
    try: obj.set_editor_property(name, value); return True
    except Exception as e: log('could not set %s.%s: %s' % (obj.get_name(), name, e)); return False

def import_tex(path, dest, kind):
    name = os.path.splitext(os.path.basename(path))[0]
    asset = dest + '/' + name
    if EAL.does_asset_exist(asset): EAL.delete_asset(asset)
    task = unreal.AssetImportTask()
    for k, v in (('filename', path), ('destination_path', dest), ('automated', True), ('save', False), ('replace_existing', True)):
        task.set_editor_property(k, v)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    t = EAL.load_asset(asset)
    set_prop(t, 'srgb', False)
    if kind == 'normal': set_prop(t, 'compression_settings', unreal.TextureCompressionSettings.TC_NORMALMAP)
    elif kind == 'mask':
        set_prop(t, 'compression_settings', unreal.TextureCompressionSettings.TC_BC7); set_prop(t, 'compression_no_alpha', True)
        set_prop(t, 'address_x', unreal.TextureAddress.TA_CLAMP); set_prop(t, 'address_y', unreal.TextureAddress.TA_CLAMP)
    else: set_prop(t, 'compression_settings', unreal.TextureCompressionSettings.TC_DEFAULT)
    EAL.save_loaded_asset(t)
    return t

COLOR = r'''
float g = saturate(M.r * 2.0 - 1.0), c = saturate(M.r * 2.0) - g, f = M.g, s = M.b;
float fine = Nm.r - 0.5, clump = Nm.b - 0.5, broad = Nmac.g - 0.5;
// linear albedos, chosen against photos of tour turf in warm late sun
float3 rough = float3(0.030, 0.092, 0.020) * (1.0 + 0.35 * fine + 0.45 * clump + 0.25 * broad);
rough = lerp(rough, float3(0.050, 0.085, 0.026), 0.35 * saturate(clump * 1.6 - 0.55));  // a few drier tufts
float fs = smoothstep(-0.2, 0.2, sin(WP.x * 3.14159 / 457.0));                         // 5-yard fairway stripes
float3 fair = float3(0.040, 0.125, 0.022) * (1.0 + 0.25 * fine + 0.25 * broad) * lerp(0.86, 1.14, lerp(0.5, fs, 0.45 + 0.55 * F));
float3 coll = float3(0.046, 0.135, 0.028) * (1.0 + 0.30 * fine + 0.15 * broad);
float cg = smoothstep(-0.15, 0.15, sin(WP.x * 3.14159 / 274.0) * sin(WP.y * 3.14159 / 274.0));   // 3-yard checkerboard
float3 grn = float3(0.042, 0.150, 0.030) * (1.0 + 0.08 * fine + 0.06 * broad) * lerp(0.88, 1.12, lerp(0.5, cg, 0.4 + 0.6 * F));
float3 sand = float3(0.60, 0.50, 0.34) * (1.0 + 0.10 * fine + 0.08 * broad);
float3 col = rough;
col = lerp(col, fair, f);
col = lerp(col, coll, c);
col = lerp(col, grn, g);
col = lerp(col, sand, s);
// the cup: 10.8 cm across, black inside with a thin white liner lip
float d = distance(WP.xy, Pin.xy);
col = lerp(col, float3(0.75, 0.75, 0.72), (1.0 - smoothstep(5.4, 6.2, d)) * g);
col = lerp(col, float3(0.004, 0.004, 0.004), (1.0 - smoothstep(4.9, 5.4, d)) * g);
return col;
'''

ROUGH = r'''
float g = saturate(M.r * 2.0 - 1.0), c = saturate(M.r * 2.0) - g;
float r = 0.90;
r = lerp(r, 0.82, M.g);
r = lerp(r, 0.70, c);
r = lerp(r, 0.55, g);
r = lerp(r, 0.95, M.b);
return r;
'''

NORMAL = r'''
// blade normals: strong in rough, softer on the fairway, nearly flat on the putting surface; rake grooves in sand
float g = saturate(M.r * 2.0 - 1.0), c = saturate(M.r * 2.0) - g;
float k = 0.55;
k = lerp(k, 0.40, M.g);
k = lerp(k, 0.50, c);
k = lerp(k, 0.18, g);
float3 n = float3(GN.xy * k, 1.0);
float3 sn = float3(SN.xy * 0.8, 1.0);
return normalize(lerp(n, sn, M.b));
'''

def custom(mat, code, inputs, out_type, x, y, desc):
    node = MEL.create_material_expression(mat, unreal.MaterialExpressionCustom, x, y)
    node.set_editor_property('code', code)
    node.set_editor_property('description', desc)
    node.set_editor_property('output_type', out_type)
    ins = []
    for n in inputs:
        ci = unreal.CustomInput(); ci.set_editor_property('input_name', n); ins.append(ci)
    node.set_editor_property('inputs', ins)
    return node

def master(noise, grass_n, sand_n, default_mask):
    path = DIR + '/M_PSG_Ground'
    if EAL.does_asset_exist(path): EAL.delete_asset(path)
    mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset('M_PSG_Ground', DIR, unreal.Material, unreal.MaterialFactoryNew())
    E = lambda cls, x, y: MEL.create_material_expression(mat, cls, x, y)
    C = MEL.connect_material_expressions
    tc = E(unreal.MaterialExpressionTextureCoordinate, -1800, -400)
    mask = E(unreal.MaterialExpressionTextureSampleParameter2D, -1600, -400)
    mask.set_editor_property('parameter_name', 'Mask')
    mask.set_editor_property('texture', default_mask)   # a linear (non-sRGB) default, matching the sampler type
    mask.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    C(tc, '', mask, 'UVs')
    pin = E(unreal.MaterialExpressionVectorParameter, -1600, -150)
    pin.set_editor_property('parameter_name', 'Pin'); pin.set_editor_property('default_value', unreal.LinearColor(0, 0, 0, 0))
    wp = E(unreal.MaterialExpressionWorldPosition, -2000, 200)
    xy = E(unreal.MaterialExpressionComponentMask, -1850, 200); xy.set_editor_property('r', True); xy.set_editor_property('g', True)
    C(wp, '', xy, '')
    def world_sample(tex, scale, y, stype):
        div = E(unreal.MaterialExpressionDivide, -1700, y); div.set_editor_property('const_b', scale)
        C(xy, '', div, 'A')
        ts = E(unreal.MaterialExpressionTextureSample, -1500, y)
        ts.set_editor_property('texture', tex); ts.set_editor_property('sampler_type', stype)
        C(div, '', ts, 'UVs')
        return ts
    nm = world_sample(noise, 350.0, 100, unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    nmac = world_sample(noise, 7000.0, 300, unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
    gn = world_sample(grass_n, 45.0, 500, unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    sn = world_sample(sand_n, 180.0, 700, unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    fres = E(unreal.MaterialExpressionFresnel, -1500, -150); fres.set_editor_property('exponent', 4.0)

    col = custom(mat, COLOR, ['M', 'WP', 'Pin', 'Nm', 'Nmac', 'F'], unreal.CustomMaterialOutputType.CMOT_FLOAT3, -900, -300, 'Turf colour')
    C(mask, 'RGB', col, 'M'); C(wp, '', col, 'WP'); C(pin, '', col, 'Pin')
    C(nm, 'RGB', col, 'Nm'); C(nmac, 'RGB', col, 'Nmac'); C(fres, '', col, 'F')
    MEL.connect_material_property(col, '', unreal.MaterialProperty.MP_BASE_COLOR)
    rough = custom(mat, ROUGH, ['M'], unreal.CustomMaterialOutputType.CMOT_FLOAT1, -900, 0, 'Turf roughness')
    C(mask, 'RGB', rough, 'M')
    MEL.connect_material_property(rough, '', unreal.MaterialProperty.MP_ROUGHNESS)
    # little sheen on long grass (it scatters light rather than reflecting it), more on the tight-mown surfaces
    spec = custom(mat, 'float g = saturate(M.r * 2.0 - 1.0); return lerp(lerp(0.10, 0.14, M.g), 0.28, g);', ['M'], unreal.CustomMaterialOutputType.CMOT_FLOAT1, -900, 150, 'Turf specular')
    C(mask, 'RGB', spec, 'M')
    MEL.connect_material_property(spec, '', unreal.MaterialProperty.MP_SPECULAR)
    nrm = custom(mat, NORMAL, ['M', 'GN', 'SN'], unreal.CustomMaterialOutputType.CMOT_FLOAT3, -900, 300, 'Turf normal')
    C(mask, 'RGB', nrm, 'M'); C(gn, 'RGB', nrm, 'GN'); C(sn, 'RGB', nrm, 'SN')
    MEL.connect_material_property(nrm, '', unreal.MaterialProperty.MP_NORMAL)
    try: MEL.set_material_usage(mat, unreal.MaterialUsage.MATUSAGE_NANITE)
    except Exception: set_prop(mat, 'used_with_nanite', True)
    MEL.recompile_material(mat); EAL.save_loaded_asset(mat)
    log('master material built')
    return mat

def instance(mat, n, mask_tex, pin_ue):
    name = 'MI_PSG_Ground_Hole%d' % n; path = DIR + '/' + name
    if EAL.does_asset_exist(path): EAL.delete_asset(path)
    mi = unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, DIR, unreal.MaterialInstanceConstant, unreal.MaterialInstanceConstantFactoryNew())
    MEL.set_material_instance_parent(mi, mat)
    MEL.set_material_instance_texture_parameter_value(mi, 'Mask', mask_tex)
    MEL.set_material_instance_vector_parameter_value(mi, 'Pin', unreal.LinearColor(pin_ue[0], pin_ue[1], pin_ue[2], 0))
    EAL.save_loaded_asset(mi)
    return mi

def apply_all(reimport=True):
    # reimport=False reuses the textures already in the project (fast re-run after a colour tweak)
    tex = lambda path, dest, kind: import_tex(path, dest, kind) if reimport or not EAL.does_asset_exist(dest + '/' + os.path.splitext(os.path.basename(path))[0]) else EAL.load_asset(dest + '/' + os.path.splitext(os.path.basename(path))[0])
    noise = tex(os.path.join(TEX, 'Detail', 'T_PSG_Noise.png'), DIR, 'color')
    grass_n = tex(os.path.join(TEX, 'Detail', 'T_PSG_GrassN.png'), DIR, 'normal')
    sand_n = tex(os.path.join(TEX, 'Detail', 'T_PSG_SandN.png'), DIR, 'normal')
    info = json.load(open(os.path.join(PROJECT, 'Import', 'holes.json')))
    masks = {}
    for h in info['holes']:
        mpath = os.path.join(TEX, 'Masks', 'T_PSG_Hole%d_Mask.png' % h['n'])
        if os.path.exists(mpath): masks[h['n']] = tex(mpath, DIR + '/Masks', 'mask')
    mat = master(noise, grass_n, sand_n, masks[min(masks)])
    for h in info['holes']:
        n = h['n']; level = '/Game/Maps/Hole%d' % n
        if not EAL.does_asset_exist(level) or n not in masks: log('skip hole %d' % n); continue
        mask = masks[n]
        p = h['pin']; pin_ue = (p[0] * 100.0, -p[1] * 100.0, p[2] * 100.0)   # Blender metres -> Unreal cm
        mi = instance(mat, n, mask, pin_ue)
        unreal.EditorLoadingAndSavingUtils.load_map(level)
        done = 0
        for a in ELL.get_all_level_actors():
            for comp in a.get_components_by_class(unreal.StaticMeshComponent):
                m = comp.get_editor_property('static_mesh')
                if m and m.get_name() == 'Terrain':
                    comp.set_material(0, mi); done += 1
        unreal.EditorLoadingAndSavingUtils.save_map(ELL.get_editor_world(), level)
        log('hole %d ground applied (%d terrain)' % (n, done))
    unreal.EditorLoadingAndSavingUtils.load_map('/Game/Maps/Hole1')
    log('done')
