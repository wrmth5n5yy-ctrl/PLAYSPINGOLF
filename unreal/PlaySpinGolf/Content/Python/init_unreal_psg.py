# Runs when the editor opens this project. Builds the PlaySpin Golf hole levels the first time only
# (when /Game/Maps/Hole1 does not exist yet). To rebuild, delete Content/Maps and reopen, or run build_course.py.
import unreal
if not unreal.EditorAssetLibrary.does_asset_exist('/Game/Maps/Hole1'):
    unreal.log('PlaySpin Golf: first open, building hole levels')
    import build_course
    build_course.build_all()
