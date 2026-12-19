"""
Full infrastructure composition preview (pre-integration).

Imports every exported library GLB, places it at its dashboard layout position,
draws connections between the nearest platform-rim anchors, and renders from the
dashboard's isometric camera angle.

  Blender --background --python composition.py
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

LIB_ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(LIB_ROOT))

from lib import materials as M  # noqa: E402
from lib import studio as S  # noqa: E402

# Dashboard layout (Three.js x, z) → Blender (x, -z); scale emphasises the core.
LAYOUT = {
    "data_center": ((0.0, 0.0), 1.15),
    "internet": ((0.0, -5.2), 1.0),
    "firewall": ((-1.8, -3.6), 1.0),
    "ids_ips": ((1.8, -3.6), 1.0),
    "vpn": ((4.2, -2.4), 0.95),
    "core_systems": ((-4.6, -0.6), 1.0),
    "databases": ((-4.6, 2.0), 1.0),
    "applications": ((-1.6, 4.2), 1.0),
    "user_services": ((1.6, 4.2), 1.0),
    "corporate_network": ((4.6, 0.2), 1.0),
    "branches": ((4.6, 2.8), 1.0),
}
CONNECTIONS = [
    ("internet", "firewall"), ("firewall", "ids_ips"), ("ids_ips", "data_center"), ("firewall", "data_center"),
    ("vpn", "data_center"), ("vpn", "corporate_network"), ("core_systems", "data_center"),
    ("databases", "core_systems"), ("databases", "data_center"), ("applications", "databases"),
    ("applications", "data_center"), ("user_services", "applications"), ("user_services", "data_center"),
    ("corporate_network", "data_center"), ("branches", "corporate_network"),
]

M.SPECS["STUDIO_Ring"] = dict(base="#04101C", metallic=0.0, roughness=0.6, emission="#123B59", strength=1.2)
M.SPECS["STUDIO_GroundGlow"] = dict(base="#050E1A", metallic=0.15, roughness=0.55, emission="#06243C", strength=0.25)


def import_asset(asset_id: str):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(LIB_ROOT / "glb" / f"{asset_id}_v01.glb"))
    new = [o for o in bpy.data.objects if o not in before]
    root = next(o for o in new if o.parent is None and o.type == "EMPTY")
    (tx, tz), scale = LAYOUT[asset_id]
    root.location = (tx, -tz, 0.0)
    root.scale = (scale,) * 3
    return root


def rim_anchors(root):
    bpy.context.view_layer.update()
    out = {}
    for c in root.children:
        if c.name.startswith("ANCHOR_"):
            key = c.name.split(".")[0].replace("ANCHOR_", "")
            if key in ("front", "back", "left", "right"):
                out[key] = c.matrix_world.translation.copy()
    return out


def nearest_pair(a: dict, b: dict):
    best = None
    for pa in a.values():
        for pb in b.values():
            d = (pa - pb).length
            if best is None or d < best[0]:
                best = (d, pa, pb)
    return best[1], best[2]


def connection(name: str, p0: Vector, p1: Vector) -> None:
    mid = (p0 + p1) / 2
    mid.z += 0.25 + (p0 - p1).length * 0.08
    cd = bpy.data.curves.new(name, "CURVE")
    cd.dimensions = "3D"
    cd.bevel_depth = 0.022
    cd.bevel_resolution = 3
    sp = cd.splines.new("BEZIER")
    sp.bezier_points.add(2)
    for bp, co in zip(sp.bezier_points, (p0, mid, p1)):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    cd.materials.append(M.get("OMC_AccentSoft"))
    obj = bpy.data.objects.new(name, cd)
    bpy.context.scene.collection.objects.link(obj)
    # Data pulses along the link
    for k, t in enumerate((0.3, 0.68)):
        q = p0.lerp(mid, t) .lerp(mid.lerp(p1, t), t)
        me = bpy.data.meshes.new(f"{name}_Pulse{k}")
        import bmesh

        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=0.05)
        bm.to_mesh(me)
        bm.free()
        for p in me.polygons:
            p.use_smooth = True
        me.materials.append(M.get("OMC_LED_Cyan"))
        po = bpy.data.objects.new(f"{name}_Pulse{k}", me)
        po.location = q
        bpy.context.scene.collection.objects.link(po)


def ground() -> None:
    import bmesh

    me = bpy.data.meshes.new("STUDIO_GroundDisc")
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, cap_ends=True, segments=128, radius=8.2)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M.get("STUDIO_GroundGlow"))
    disc = bpy.data.objects.new("STUDIO_GroundDisc", me)
    disc.location.z = 0.0005
    S.studio_collection().objects.link(disc)
    for i, r in enumerate((2.6, 4.9, 7.2)):
        bm = bmesh.new()
        segs, tube = 192, 0.012
        verts = []
        for s in range(segs):
            a = math.tau * s / segs
            verts.append((bm.verts.new((math.cos(a) * (r - tube), math.sin(a) * (r - tube), 0.002)),
                          bm.verts.new((math.cos(a) * (r + tube), math.sin(a) * (r + tube), 0.002))))
        for s in range(segs):
            a0, b0 = verts[s]
            a1, b1 = verts[(s + 1) % segs]
            bm.faces.new((a0, a1, b1, b0))
        rme = bpy.data.meshes.new(f"STUDIO_Ring{i}")
        bm.to_mesh(rme)
        bm.free()
        rme.materials.append(M.get("STUDIO_Ring"))
        ro = bpy.data.objects.new(f"STUDIO_Ring{i}", rme)
        S.studio_collection().objects.link(ro)


def main() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S.setup_render(res=(2560, 1440), samples=128)
    S.setup_world()
    S.setup_lights(scale=2.6, center=(0, 0, 0.6))
    S.add_floor(80)
    ground()
    roots = {aid: import_asset(aid) for aid in LAYOUT}
    anchors = {aid: rim_anchors(r) for aid, r in roots.items()}
    for a, b in CONNECTIONS:
        p0, p1 = nearest_pair(anchors[a], anchors[b])
        connection(f"Link_{a}_{b}", p0, p1)
    S.setup_camera(target=(0.15, 0.1, 0.55), ortho_scale=17.6, azimuth=45.0, elevation=35.7, distance=40)
    out = LIB_ROOT / "showcase"
    out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "composition_v01.blend"))
    S.render(out / "composition_v01.png")
    print("[ok] composition rendered")


main()
