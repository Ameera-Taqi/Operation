"""
Web export: merge meshes per material (one draw call per material), export only
the asset hierarchy (root empty + merged meshes + ANCHOR_* empties), then
re-import the GLB into an empty scene and validate it.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

from . import materials as M


def merge_by_material(root: bpy.types.Object, asset_id: str) -> list[bpy.types.Object]:
    bpy.context.view_layer.update()
    col = root.users_collection[0]
    meshes = [o for o in col.all_objects if o.type == "MESH"]
    buckets: dict[str, list[bpy.types.Object]] = {}
    for o in meshes:
        mat = o.data.materials[0] if o.data.materials else None
        buckets.setdefault(mat.name if mat else "none", []).append(o)

    inv_root = root.matrix_world.inverted()
    merged = []
    for mat_name, objs in buckets.items():
        bm = bmesh.new()
        for o in objs:
            me = o.data.copy()
            me.transform(inv_root @ o.matrix_world)
            bm.from_mesh(me)
            bpy.data.meshes.remove(me)
        me = bpy.data.meshes.new(f"{asset_id}_{mat_name}")
        bm.to_mesh(me)
        bm.free()
        me.materials.clear()
        if mat_name != "none":
            me.materials.append(bpy.data.materials[mat_name])
        obj = bpy.data.objects.new(f"{asset_id}_{mat_name}", me)
        col.objects.link(obj)
        obj.parent = root
        merged.append(obj)

    for o in meshes:
        bpy.data.objects.remove(o, do_unlink=True)
    # Drop now-empty helper groups (keep ANCHOR_* empties)
    for o in list(col.all_objects):
        if o.type == "EMPTY" and o is not root and not o.name.startswith("ANCHOR_"):
            for c in list(o.children):
                c.parent = root
            bpy.data.objects.remove(o, do_unlink=True)
    for o in col.all_objects:
        if o.name.startswith("ANCHOR_"):
            o.parent = root
    return merged


def export_glb(root: bpy.types.Object, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        o.select_set(False)
    col = root.users_collection[0]
    for o in col.all_objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_extras=True,
        export_yup=True,
        export_cameras=False,
        export_lights=False,
        export_texcoords=False,
        export_normals=True,
        export_materials="EXPORT",
    )


def validate_glb(path: Path, expected_anchor_keys) -> dict:
    """Re-import in a clean scene and inspect geometry / materials / dimensions / orientation."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.view_layer.update()
    objs = list(bpy.context.scene.objects)
    meshes = [o for o in objs if o.type == "MESH"]
    anchors = {o.name.replace("ANCHOR_", ""): tuple(round(c, 4) for c in o.matrix_world.translation)
               for o in objs if o.name.startswith("ANCHOR_")}
    tris = 0
    mats = set()
    lo = Vector((math.inf,) * 3)
    hi = Vector((-math.inf,) * 3)
    deps = bpy.context.evaluated_depsgraph_get()
    for o in meshes:
        me = o.evaluated_get(deps).to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        for v in me.vertices:
            w = o.matrix_world @ v.co
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
        for m in o.data.materials:
            if m:
                mats.add(m.name)
        o.evaluated_get(deps).to_mesh_clear()

    size = hi - lo
    center = (hi + lo) / 2
    front = anchors.get("front")
    checks = {
        "has_meshes": len(meshes) > 0,
        "ground_aligned": abs(lo.z) < 0.01,
        "centered_x": abs(center.x) < 0.06,
        "centered_y": abs(center.y) < 0.12,
        "front_is_minus_y": bool(front and front[1] < 0),
        "anchors_present": all(k in anchors for k in expected_anchor_keys),
        "no_studio_objects": not any(o.name.startswith("STUDIO_") for o in objs),
        "no_cameras_or_lights": not any(o.type in ("CAMERA", "LIGHT") for o in objs),
    }
    return {
        "meshes": len(meshes),
        "drawCalls": len(meshes),
        "triangles": tris,
        "materials": sorted(mats),
        "bboxMin": [round(v, 4) for v in lo],
        "bboxMax": [round(v, 4) for v in hi],
        "dimensions": [round(v, 4) for v in size],
        "anchorsBlender": anchors,
        "checks": checks,
        "ok": all(checks.values()),
    }


def blender_to_gltf(co) -> list[float]:
    x, y, z = co
    return [round(x, 4), round(z, 4), round(-y, 4)]


def write_metadata(path: Path, *, asset_id: str, display: dict, plat: dict, anchors: dict, validation: dict, files: dict) -> dict:
    meta = {
        "id": asset_id,
        "name": display,
        "version": "v01",
        "units": "meters (stylized)",
        "conventions": {
            "up": "+Z Blender / +Y glTF",
            "forward": "-Y Blender / +Z glTF (front faces the dashboard camera)",
            "origin": "platform center, ground level",
        },
        "platform": plat,
        "anchors": {
            "blender": {k: list(v) for k, v in anchors.items()},
            "gltf": {k: blender_to_gltf(v) for k, v in anchors.items()},
        },
        "materials": [M.describe(n) for n in validation["materials"]],
        "validation": validation,
        "files": files,
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(meta, indent=2))
    return meta
