# PlaySpin Golf look development: golden-hour lighting, atmosphere, broadcast post-processing and reflective water,
# applied to every hole level. Target: the owner's reference board (low warm sun with long shadows and sun flare
# through pines, soft haze in the trees, mirror-like ponds with gentle ripples, rich but natural greens).
# Run in the editor: py import importlib, look_dev; importlib.reload(look_dev); look_dev.apply_all()
import os, unreal

EAL, ELL = unreal.EditorAssetLibrary, unreal.EditorLevelLibrary
MEL = unreal.MaterialEditingLibrary
PROJECT = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
TEX_SRC = os.path.join(PROJECT, 'Import', 'Textures', 'T_PSG_WaterRipples_N.png')
MAT_DIR = '/Game/PSG/Materials'

def log(m): unreal.log('PlaySpin Golf look: ' + m)

def set_prop(obj, name, value):
    try:
        obj.set_editor_property(name, value); return True
    except Exception as e:
        log('could not set %s.%s: %s' % (obj.get_name(), name, e)); return False

# ---------- water ----------
def water_normal_texture():
    path = MAT_DIR + '/T_PSG_WaterRipples_N'
    if EAL.does_asset_exist(path): return EAL.load_asset(path)
    task = unreal.AssetImportTask()
    task.set_editor_property('filename', TEX_SRC); task.set_editor_property('destination_path', MAT_DIR)
    task.set_editor_property('automated', True); task.set_editor_property('save', False)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    tex = EAL.load_asset(path)
    set_prop(tex, 'compression_settings', unreal.TextureCompressionSettings.TC_NORMALMAP)
    set_prop(tex, 'srgb', False)
    EAL.save_loaded_asset(tex)
    return tex

def water_material():
    path = MAT_DIR + '/M_PSG_Water'
    if EAL.does_asset_exist(path): EAL.delete_asset(path)
    tex = water_normal_texture()
    mat = unreal.AssetToolsHelpers.get_asset_tools().create_asset('M_PSG_Water', MAT_DIR, unreal.Material, unreal.MaterialFactoryNew())
    E = lambda cls, x, y: MEL.create_material_expression(mat, cls, x, y)
    # deep, slightly green-brown pond colour; almost all of the look comes from Lumen reflections of sky and trees
    base = E(unreal.MaterialExpressionConstant3Vector, -400, -200); base.set_editor_property('constant', unreal.LinearColor(0.012, 0.022, 0.018, 1))
    MEL.connect_material_property(base, '', unreal.MaterialProperty.MP_BASE_COLOR)
    rough = E(unreal.MaterialExpressionConstant, -400, 0); rough.set_editor_property('r', 0.035)
    MEL.connect_material_property(rough, '', unreal.MaterialProperty.MP_ROUGHNESS)
    spec = E(unreal.MaterialExpressionConstant, -400, 80); spec.set_editor_property('r', 0.5)
    MEL.connect_material_property(spec, '', unreal.MaterialProperty.MP_SPECULAR)
    # ripples: two scrolling samples of the ripple normal map in world space (the water mesh has no UVs)
    wp = E(unreal.MaterialExpressionWorldPosition, -1400, 300)
    mask = E(unreal.MaterialExpressionComponentMask, -1250, 300); mask.set_editor_property('r', True); mask.set_editor_property('g', True)
    MEL.connect_material_expressions(wp, '', mask, '')
    samples = []
    for i, (scale, sx, sy) in enumerate(((900.0, 0.012, 0.007), (370.0, -0.009, 0.015))):
        div = E(unreal.MaterialExpressionDivide, -1100, 220 + i * 200)
        div.set_editor_property('const_b', scale)
        MEL.connect_material_expressions(mask, '', div, 'A')
        pan = E(unreal.MaterialExpressionPanner, -950, 220 + i * 200)
        pan.set_editor_property('speed_x', sx); pan.set_editor_property('speed_y', sy)
        MEL.connect_material_expressions(div, '', pan, 'Coordinate')
        ts = E(unreal.MaterialExpressionTextureSample, -780, 220 + i * 200)
        ts.set_editor_property('texture', tex); ts.set_editor_property('sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL)
        MEL.connect_material_expressions(pan, '', ts, 'UVs')
        samples.append(ts)
    add = E(unreal.MaterialExpressionAdd, -600, 300)
    MEL.connect_material_expressions(samples[0], 'RGB', add, 'A'); MEL.connect_material_expressions(samples[1], 'RGB', add, 'B')
    flat = E(unreal.MaterialExpressionConstant3Vector, -600, 450); flat.set_editor_property('constant', unreal.LinearColor(0, 0, 1, 1))
    lerp = E(unreal.MaterialExpressionLinearInterpolate, -450, 350); lerp.set_editor_property('const_alpha', 0.22)
    MEL.connect_material_expressions(flat, '', lerp, 'A'); MEL.connect_material_expressions(add, '', lerp, 'B')
    norm = E(unreal.MaterialExpressionNormalize, -300, 350)
    MEL.connect_material_expressions(lerp, '', norm, '')
    MEL.connect_material_property(norm, '', unreal.MaterialProperty.MP_NORMAL)
    try: MEL.set_material_usage(mat, unreal.MaterialUsage.MATUSAGE_NANITE) if hasattr(MEL, 'set_material_usage') else set_prop(mat, 'used_with_nanite', True)
    except Exception: set_prop(mat, 'used_with_nanite', True)
    MEL.recompile_material(mat); EAL.save_loaded_asset(mat)
    log('water material built')
    return mat

# ---------- light and atmosphere ----------
def mesh_name(actor):
    c = actor.get_component_by_class(unreal.StaticMeshComponent)
    m = c.get_editor_property('static_mesh') if c else None
    return (m.get_name() if m else ''), c

def relight_level(water):
    actors = ELL.get_all_level_actors()
    for a in actors:
        if isinstance(a, unreal.DirectionalLight):
            # golden hour: sun 19 degrees up, ahead and to the left of the tee so the player looks into warm backlight
            a.set_actor_rotation(unreal.Rotator(roll=0, pitch=-19, yaw=72), False)
            lc = a.get_component_by_class(unreal.DirectionalLightComponent)
            for k, v in (('intensity', 9.0), ('use_temperature', True), ('temperature', 5200.0), ('atmosphere_sun_light', True),
                         ('cast_volumetric_shadow', True), ('volumetric_scattering_intensity', 0.6), ('enable_light_shaft_bloom', True),
                         ('bloom_scale', 0.12), ('bloom_threshold', 4.0), ('light_source_angle', 0.6)):
                set_prop(lc, k, v)
        elif isinstance(a, unreal.ExponentialHeightFog):
            fc = a.get_component_by_class(unreal.ExponentialHeightFogComponent)
            for k, v in (('fog_density', 0.0022), ('fog_height_falloff', 0.12), ('enable_volumetric_fog', True),
                         ('volumetric_fog_scattering_distribution', 0.75), ('volumetric_fog_extinction_scale', 0.3),
                         ('fog_inscattering_luminance', unreal.LinearColor(0.36, 0.40, 0.46, 1)), ('start_distance', 6000.0)):
                set_prop(fc, k, v)
        elif isinstance(a, unreal.SkyLight):
            sc = a.get_component_by_class(unreal.SkyLightComponent)
            set_prop(sc, 'real_time_capture', True); set_prop(sc, 'intensity', 1.1)
        elif isinstance(a, unreal.PostProcessVolume):
            ELL.destroy_actor(a)
        else:
            name, comp = mesh_name(a)
            if comp and 'Water' in name and water: comp.set_material(0, water)
    ppv = ELL.spawn_actor_from_class(unreal.PostProcessVolume, unreal.Vector(0, 0, 0))
    ppv.set_editor_property('unbound', True)
    s = ppv.get_editor_property('settings')
    for k, v in (('bloom_intensity', 0.55), ('vignette_intensity', 0.2), ('film_grain_intensity', 0.0),
                 ('auto_exposure_method', unreal.AutoExposureMethod.AEM_HISTOGRAM), ('auto_exposure_bias', 0.35),
                 ('auto_exposure_min_brightness', 0.6), ('auto_exposure_max_brightness', 2.0),
                 ('white_temp', 5900.0), ('color_saturation', unreal.Vector4(1.06, 1.06, 1.04, 1.0)),
                 ('color_contrast', unreal.Vector4(1.05, 1.05, 1.05, 1.0)), ('ambient_occlusion_intensity', 0.65),
                 ('lens_flare_intensity', 0.35), ('lumen_final_gather_quality', 1.5), ('lumen_reflection_quality', 1.5),
                 ('motion_blur_amount', 0.0)):
        try:
            s.set_editor_property(k, v); s.set_editor_property('override_' + k, True)
        except Exception as e:
            log('post setting %s: %s' % (k, e))
    ppv.set_editor_property('settings', s)

def apply_all():
    water = water_material()
    n = 1
    while EAL.does_asset_exist('/Game/Maps/Hole%d' % n):
        unreal.EditorLoadingAndSavingUtils.load_map('/Game/Maps/Hole%d' % n)
        relight_level(water)
        unreal.EditorLoadingAndSavingUtils.save_map(ELL.get_editor_world(), '/Game/Maps/Hole%d' % n)
        log('hole %d relit' % n); n += 1
    unreal.EditorLoadingAndSavingUtils.load_map('/Game/Maps/Hole1')
    log('done')
