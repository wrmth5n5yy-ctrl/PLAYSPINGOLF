# Scratch runner: the console types "py go.py"; this file holds whatever step is being run.
import importlib, foliage_ue
importlib.reload(foliage_ue)
foliage_ue.apply_all(False, [1])
