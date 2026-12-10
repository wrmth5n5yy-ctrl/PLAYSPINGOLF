# PlaySpin Golf: use the free Quixel Megascans grasses from Fab (Wild Grass, Ribbon Grass, Grass; Fab Standard
# License, downloaded on the owner's approval 2026-12-10) for the taller tufts round trees and in the outer rough.
# The dense short rough along the fairway edges stays on our own light blade clumps (cheap enough for a laptop).
# Placement comes from the same per-hole lists as foliage_ue (Import/Foliage/PSG_Hole<n>_foliage.json, 'tuft').
# Run in the editor: py import importlib, fab_foliage; importlib.reload(fab_foliage); fab_foliage.apply_all()
import os, json, random, unreal
import foliage_ue

EAL, ELL = unreal.EditorAssetLibrary, unreal.EditorLevelLibrary
PROJECT = foliage_ue.PROJECT

def log(m): unreal.log('PlaySpin Golf fab: ' + m)

def fab_meshes():
    """Static meshes of the downloaded Megascans plants (highest detail only), with their heights in cm."""
    out = []
    for p in EAL.list_assets('/Game/Fab/Megascans/Plants', recursive=True, include_folder=False):
        a = EAL.load_asset(p)
        if not isinstance(a, unreal.StaticMesh): continue
        n = a.get_name().lower()
        if 'billboard' in n or ('lod' in n and not n.endswith('lod0')): continue
        b = a.get_bounding_box()
        h = max(1.0, b.max.z - b.min.z)
        out.append((a, h))
    for a, h in out: log('mesh %s %.0f cm' % (a.get_path_name(), h))
    return out

def apply_all(holes=None):
    meshes = fab_meshes()
    if not meshes: log('no Megascans plants found - download them from Fab first'); return
    info = json.load(open(os.path.join(PROJECT, 'Import', 'holes.json')))
    for h in info['holes']:
        n = h['n']
        if holes and n not in holes: continue
        level = '/Game/Maps/Hole%d' % n
        path = os.path.join(foliage_ue.SRC, 'PSG_Hole%d_foliage.json' % n)
        if not EAL.does_asset_exist(level) or not os.path.exists(path): continue
        unreal.EditorLoadingAndSavingUtils.load_map(level)
        holder = next((a for a in ELL.get_all_level_actors() if a.get_actor_label() == 'PSG_Foliage'), None)
        if not holder: log('hole %d: no PSG_Foliage actor (run foliage_ue first)' % n); continue
        # remove the old tuft components (ours, or Megascans ones from an earlier run)
        fab_paths = {m.get_path_name() for m, _ in meshes}
        for c in holder.get_components_by_class(unreal.HierarchicalInstancedStaticMeshComponent):
            m = c.get_editor_property('static_mesh')
            if m and (m.get_name() == 'Grass_Tuft' or m.get_path_name() in fab_paths): c.clear_instances()
        rnd = random.Random(n * 17)
        groups = {i: [] for i in range(len(meshes))}
        for (x, y, z, yaw, sxy, sz) in json.load(open(path))['tuft']:
            if rnd.random() > 0.4: continue                     # scanned clumps cost more: use 40% of the spots
            i = rnd.randrange(len(meshes)); mesh, hcm = meshes[i]
            s = (32.0 + 28.0 * rnd.random()) * sz / hcm          # 30-80 cm tall clumps
            groups[i].append(unreal.Transform(location=unreal.Vector(x, y, z), rotation=unreal.Rotator(roll=0, pitch=0, yaw=yaw), scale=unreal.Vector(s, s, s)))
        for i, t in groups.items():
            if t: foliage_ue.add_ism(holder, meshes[i][0], t, 9000, False, False)
        unreal.EditorLoadingAndSavingUtils.save_map(ELL.get_editor_world(), level)
        log('hole %d: %d Megascans tufts' % (n, sum(len(t) for t in groups.values())))
    unreal.EditorLoadingAndSavingUtils.load_map('/Game/Maps/Hole1')
    log('done')
