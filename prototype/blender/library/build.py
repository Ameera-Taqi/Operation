"""
Build one or more library assets: model → save .blend → render preview →
merge/export GLB → re-import validation → metadata JSON.

  Blender --background --python build.py -- core_systems databases
  Blender --background --python build.py -- all
  Blender --background --python build.py -- databases --no-render
"""

from __future__ import annotations

import importlib
import json
import sys
import time
import traceback
from pathlib import Path

import bpy

LIB_ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(LIB_ROOT))

from lib import export as X  # noqa: E402
from lib import modeling as G  # noqa: E402
from lib import studio as S  # noqa: E402

ASSETS = [
    "data_center",
    "core_systems",
    "databases",
    "firewall",
    "internet",
    "ids_ips",
    "vpn",
    "corporate_network",
    "applications",
    "user_services",
    "branches",
]

OUT = {
    "blend": LIB_ROOT / "blend",
    "glb": LIB_ROOT / "glb",
    "renders": LIB_ROOT / "renders",
    "meta": LIB_ROOT / "metadata",
}


def build_one(asset_id: str, render: bool = True) -> dict:
    t0 = time.time()
    mod = importlib.import_module(f"assets.{asset_id}")
    bpy.ops.wm.read_factory_settings(use_empty=True)

    root = G.begin_asset(asset_id)
    info = mod.build()  # -> {"display": {...}, "platform": {...}, "top": float}
    anchors = G.add_anchors(info["platform"], info["top"])

    S.build_preview_studio(target_z=info.get("camera_target_z", 0.8), ortho_scale=info.get("ortho_scale", S.PREVIEW_ORTHO))
    for p in OUT.values():
        p.mkdir(parents=True, exist_ok=True)
    blend = OUT["blend"] / f"{asset_id}_v01.blend"
    bpy.ops.wm.save_as_mainfile(filepath=str(blend))

    png = OUT["renders"] / f"{asset_id}_v01.png"
    if render:
        S.render(png)

    X.merge_by_material(root, asset_id)
    glb = OUT["glb"] / f"{asset_id}_v01.glb"
    X.export_glb(root, glb)

    validation = X.validate_glb(glb, anchors.keys())
    validation["sizeBytes"] = glb.stat().st_size
    files = {k: str(v.relative_to(LIB_ROOT)) for k, v in (("blend", blend), ("glb", glb), ("preview", png))}
    files["script"] = f"assets/{asset_id}.py"
    meta = X.write_metadata(
        OUT["meta"] / f"{asset_id}_v01.json",
        asset_id=asset_id,
        display=info["display"],
        plat=info["platform"],
        anchors=anchors,
        validation=validation,
        files=files,
    )
    print(f"[ok] {asset_id}: {json.dumps(validation['checks'])} tris={validation['triangles']} "
          f"draws={validation['drawCalls']} size={validation['sizeBytes']}B in {time.time() - t0:.1f}s")
    return meta


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    render = "--no-render" not in argv
    names = [a for a in argv if not a.startswith("--")]
    if not names or names == ["all"]:
        names = ASSETS
    failed = []
    for name in names:
        try:
            build_one(name, render=render)
        except Exception:
            traceback.print_exc()
            failed.append(name)
    if failed:
        print(f"[fail] {failed}")
        sys.exit(1)


main()
