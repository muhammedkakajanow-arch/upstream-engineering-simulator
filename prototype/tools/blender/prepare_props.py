"""Convert downloaded Poly Haven (CC0) glTF props into compact GLB files.

    python -I prepare_props.py <src_dir> <out_dir> [texture_px=512]

<src_dir> holds one folder per prop id with <id>.gltf (+ .bin, textures/), as
served by https://api.polyhaven.com/files/<id> (1k glTF). Textures are scaled
down for mobile and embedded as JPEG. Licences: prototype/assets/LICENSES.md.
<out_dir>: assets/props; tools/pack_textures.py makes the files of the app from them.
"""
import os
import sys

import bpy  # noqa: E402

PROPS = ['barrel_03', 'korean_fire_extinguisher_01', 'propane_tank', 'wooden_crate_01',
         'utility_box_01', 'industrial_pastic_container', 'metal_jerrycan']

args = [a for a in sys.argv[1:] if not a.endswith('.py')]
SRC, OUT = args[0], args[1]
PX = int(args[2]) if len(args) > 2 else 512
TARGET_TRIS = 1500  # per prop: small set dressing must stay cheap on phones
os.makedirs(OUT, exist_ok=True)

for pid in PROPS:
    path = os.path.join(SRC, pid, f'{pid}.gltf')
    if not os.path.exists(path):
        print('skip (missing)', pid)
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    for img in bpy.data.images:
        if img.size[0] > PX:
            img.scale(PX, PX)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    total = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes)
    ratio = min(1.0, TARGET_TRIS / max(total, 1))
    if ratio < 1.0:
        for o in meshes:
            mod = o.modifiers.new('decimate', 'DECIMATE')
            mod.ratio = ratio
    out = os.path.join(OUT, f'{pid}.glb')
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_image_format='JPEG', export_apply=True,
                              export_image_quality=82, export_cameras=False, export_lights=False)
    print(f'{pid}: {total} -> ~{int(total * ratio)} tris, {os.path.getsize(out) / 1e6:.2f} MB')
