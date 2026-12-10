# Scratch runner: the console types "py go.py"; this file holds whatever step is being run.
import importlib, foliage_ue, fab_foliage
for m in (foliage_ue, fab_foliage): importlib.reload(m)
fab_foliage.apply_all([1])   # try Megascans tufts on hole 1 first
