# PlaySpin Golf: builds one level per hole from the glTF models in <project>/Import (made in Blender from the web game's
# own terrain data): terrain, fairways, greens, bunkers, water, trees and flag, plus sun, sky, clouds, fog, sky light and
# a PlayerStart on the tee looking at the pin. Run from the editor: Tools > Execute Python Script > build_course.py
import os, json, unreal

PROJECT = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
IMPORT = os.path.join(PROJECT, 'Import')
EAL, ELL = unreal.EditorAssetLibrary, unreal.EditorLevelLibrary

def log(m): unreal.log('PlaySpin Golf: ' + m)

def spawn(cls, loc=(0, 0, 0), rot=(0, 0, 0)):
    # rot is (pitch, yaw, roll); unreal.Rotator's positional order is (roll, pitch, yaw), so pass by name
    return ELL.spawn_actor_from_class(cls, unreal.Vector(*loc), unreal.Rotator(pitch=rot[0], yaw=rot[1], roll=rot[2]))

def add_environment():
    sun = spawn(unreal.DirectionalLight, (0, 0, 2000), (-38, 35, 0))   # pitch -38: late-morning sun
    lc = sun.get_component_by_class(unreal.DirectionalLightComponent)
    lc.set_editor_property('intensity', 10.0); lc.set_editor_property('atmosphere_sun_light', True)
    spawn(unreal.SkyAtmosphere)
    sl = spawn(unreal.SkyLight, (0, 0, 1000)); slc = sl.get_component_by_class(unreal.SkyLightComponent)
    slc.set_editor_property('real_time_capture', True)
    for name in ('VolumetricCloud', 'ExponentialHeightFog'):
        cls = getattr(unreal, name, None)
        if cls: spawn(cls)
    # everything lit live by Lumen: movable lights and no baked lighting, so the editor never asks for a lighting rebuild
    for a in (sun, sl): a.root_component.set_mobility(unreal.ComponentMobility.MOVABLE)
    try:
        ws = ELL.get_editor_world().get_world_settings()
        ws.set_editor_property('force_no_precomputed_lighting', True)
    except Exception as e:
        log('world settings: %s' % e)

def import_scene(glb, dest):
    """Import a glTF as actors in the open level (keeps every object's transform); fall back to a plain mesh import."""
    try:
        mgr = unreal.InterchangeManager.get_interchange_manager_scripted()
        src = unreal.InterchangeManager.create_source_data(glb)
        params = unreal.ImportAssetParameters(); params.is_automated = True
        if mgr.import_scene(dest, src, params): return True
    except Exception as e:
        log('scene import failed, using asset import: %s' % e)
    task = unreal.AssetImportTask()
    task.set_editor_property('filename', glb); task.set_editor_property('destination_path', dest)
    task.set_editor_property('automated', True); task.set_editor_property('save', True)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
    for p in task.get_editor_property('imported_object_paths') or []:
        a = EAL.load_asset(p)
        if isinstance(a, unreal.StaticMesh): ELL.spawn_actor_from_object(a, unreal.Vector(0, 0, 0))
    return False

def build_hole(n, info):
    level = '/Game/Maps/Hole%d' % n
    if EAL.does_asset_exist(level): EAL.delete_asset(level)
    unreal.EditorLoadingAndSavingUtils.new_blank_map(False)
    # replace this hole's previously imported models (e.g. after the trees were remodelled)
    if EAL.does_directory_exist('/Game/Holes/Hole%d' % n): EAL.delete_directory('/Game/Holes/Hole%d' % n)
    add_environment()
    # newest models first: Import/Pines holds the holes rebuilt with pine trees
    glb = os.path.join(IMPORT, 'Pines', 'PSG_Hole%d.glb' % n)
    if not os.path.exists(glb): glb = os.path.join(IMPORT, 'PSG_Hole%d.glb' % n)
    import_scene(glb, '/Game/Holes/Hole%d' % n)
    # Blender metres -> Unreal centimetres; Unreal's Y axis is Blender's Y mirrored
    tee, pin = info['tee'], info['pin']
    to_ue = lambda p: (p[0] * 100.0, -p[1] * 100.0, p[2] * 100.0)
    t, q = to_ue(tee), to_ue(pin)
    import math
    yaw = math.degrees(math.atan2(q[1] - t[1], q[0] - t[0]))
    spawn(unreal.PlayerStart, (t[0], t[1], t[2] + 120), (0, yaw, 0))
    unreal.EditorLoadingAndSavingUtils.save_map(ELL.get_editor_world(), level)
    log('built ' + level)

def fix_materials():
    """Mark every imported course material as used with Nanite (the course meshes are Nanite since Shader Model 6 is on);
    without the flag Unreal draws the default material in game."""
    n = 0
    for path in EAL.list_assets('/Game/Holes', recursive=True, include_folder=False):
        a = EAL.load_asset(path)
        if isinstance(a, unreal.Material):
            ok = unreal.MaterialEditingLibrary.set_material_usage(a, unreal.MaterialUsage.MATUSAGE_NANITE) if hasattr(unreal.MaterialEditingLibrary, 'set_material_usage') else False
            if not ok:
                try: a.set_editor_property('used_with_nanite', True); ok = True
                except Exception as e: log('nanite flag %s: %s' % (path, e))
            unreal.MaterialEditingLibrary.recompile_material(a)
            EAL.save_loaded_asset(a); n += 1
    log('materials marked for Nanite: %d' % n)

def build_all():
    info = json.load(open(os.path.join(IMPORT, 'holes.json')))
    for h in info['holes']: build_hole(h['n'], h)
    if EAL.does_asset_exist('/Game/Maps/Hole1'): unreal.EditorLoadingAndSavingUtils.load_map('/Game/Maps/Hole1')
    fix_materials()
    log('done: %d holes' % len(info['holes']))

if __name__ == '__main__':
    build_all()
