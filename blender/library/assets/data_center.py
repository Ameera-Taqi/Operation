"""
Data Center — approved Blender geometry, reused unchanged.

Imports the approved export (read-only) from blender/exports/data_center_v01.glb,
rotates it 180° so the populated rack fronts face -Y (library forward), and maps
its materials onto the shared library so it matches the other assets.
The approved source .blend / .glb / script are never modified.
"""

from __future__ import annotations

import math
from pathlib import Path

import bpy

from lib import materials as M
from lib import modeling as G

DISPLAY = {"en": "Data Center", "ar": "مركز البيانات"}
SOURCE = Path(__file__).resolve().parents[2] / "exports" / "data_center_v01.glb"

MATERIAL_MAP = {
    "DC_Chassis": "OMC_NavyMetal",
    "DC_Panel": "OMC_MetalBlue",
    "DC_ServerUnit": "OMC_Graphite",
    "DC_Gap": "OMC_Gap",
    "DC_Vent": "OMC_Gap",
    "DC_CyanEmissive": "OMC_CyanEmit",
    "DC_LED_Green": "OMC_LED_Green",
    "DC_LED_Amber": "OMC_LED_Amber",
    "DC_LED_Blue": "OMC_LED_Cyan",
    "DC_Platform": "OMC_PlatformBody",
    "DC_PlatformEdge": "OMC_PlatformEdgeSoft",
}
# Large flat surfaces that were emissive in the source and clip to white
OBJECT_OVERRIDES = {
    "Platform_Glow": "OMC_PlatformTop",
    "Platform_Edge": "OMC_PlatformTop",
}
SUFFIX_OVERRIDES = {
    "_Top": "OMC_MetalBlue",
}
# 54 per-unit face strips: electric blue reads as detail instead of a glowing wall
INFIX_OVERRIDES = {
    "_Strip_": "OMC_AccentSoft",
    "_SideAccent_": "OMC_AccentSoft",
    # Flat unit faceplates mirror the key light as white bars; graphite keeps them as detail
    "_Face_": "OMC_Graphite",
}


def _library_trim(w: float, d: float) -> None:
    """Library-standard cyan side band and inset perimeter line, overlaid on the approved slab."""
    G.box("Platform_LibGlowBand", (w - 0.024, d - 0.024, 0.01), (0, 0, 0.093), "OMC_PlatformEdge", bevel=0.003)
    inset, line, z = 0.055, 0.016, G.PLATFORM_HEIGHT + 0.0015
    iw, idp = w - 2 * inset, d - 2 * inset
    G.box("Platform_RimLine_F", (iw, line, 0.004), (0, -idp / 2, z), "OMC_PlatformEdge", bevel=0)
    G.box("Platform_RimLine_B", (iw, line, 0.004), (0, idp / 2, z), "OMC_PlatformEdge", bevel=0)
    G.box("Platform_RimLine_L", (line, idp - line, 0.004), (-iw / 2, 0, z), "OMC_PlatformEdge", bevel=0)
    G.box("Platform_RimLine_R", (line, idp - line, 0.004), (iw / 2, 0, z), "OMC_PlatformEdge", bevel=0)


def build() -> dict:
    if not SOURCE.exists():
        raise FileNotFoundError(f"Approved Data Center export not found: {SOURCE}")
    col = G.root().users_collection[0]
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(SOURCE))
    imported = [o for o in bpy.data.objects if o not in before]

    pivot = G.group("DC_Pivot", rot=(0, 0, math.pi))
    for o in imported:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
        if o.parent is None:
            o.parent = pivot
        if o.type != "MESH":
            continue
        src = o.data.materials[0].name if o.data.materials else ""
        target = OBJECT_OVERRIDES.get(o.name)
        if target is None:
            for suf, mat in SUFFIX_OVERRIDES.items():
                if o.name.endswith(suf):
                    target = mat
            for inf, mat in INFIX_OVERRIDES.items():
                if inf in o.name:
                    target = mat
        target = target or MATERIAL_MAP.get(src.split(".")[0])
        if target:
            o.data.materials.clear()
            o.data.materials.append(M.get(target))

    plat = {"width": 2.62, "depth": 1.62, "height": G.PLATFORM_HEIGHT}
    _library_trim(plat["width"], plat["depth"])
    return {"display": DISPLAY, "platform": plat, "top": 2.17, "camera_target_z": 0.95, "ortho_scale": 4.3}
