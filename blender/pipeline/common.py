"""
Reusable Blender automation helpers (materials, lighting, camera, export).
Executed only inside Blender's embedded Python (bpy).
"""

from __future__ import annotations

import math
import os
from pathlib import Path

import bpy
from mathutils import Euler, Vector


# —— Project paths (relative to this file: blender/pipeline/) ——
PIPELINE_DIR = Path(__file__).resolve().parent
BLENDER_ROOT = PIPELINE_DIR.parent
ASSETS_DIR = BLENDER_ROOT / "assets"
RENDERS_DIR = BLENDER_ROOT / "renders"
EXPORTS_DIR = BLENDER_ROOT / "exports"
SCRIPTS_DIR = BLENDER_ROOT / "scripts"


def ensure_dirs(*paths: Path) -> None:
    for p in paths:
        p.mkdir(parents=True, exist_ok=True)


def clear_scene() -> None:
    """Remove default objects / orphan data for a clean generation."""
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            block.remove(item)


def set_cycles(samples: int = 128, use_gpu: bool = True) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "Filmic"
    scene.view_settings.look = "Medium High Contrast"

    if use_gpu:
        prefs = bpy.context.preferences.addons.get("cycles")
        if prefs:
            cprefs = prefs.preferences
            # Prefer METAL on Apple Silicon
            try:
                cprefs.compute_device_type = "METAL"
                for device in cprefs.devices:
                    device.use = True
                scene.cycles.device = "GPU"
            except Exception:
                scene.cycles.device = "CPU"


def principled_material(
    name: str,
    *,
    base_color=(0.05, 0.08, 0.12, 1.0),
    metallic: float = 0.85,
    roughness: float = 0.28,
    emission_color=(0.0, 0.0, 0.0, 1.0),
    emission_strength: float = 0.0,
    specular: float = 0.5,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (300, 0)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (0, 0)

    bsdf.inputs["Base Color"].default_value = base_color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    elif "Specular" in bsdf.inputs:
        bsdf.inputs["Specular"].default_value = specular

    # Emission — Blender 4+/5 uses Emission Color + Emission Strength
    if "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission_color
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    elif "Emission" in bsdf.inputs:
        bsdf.inputs["Emission"].default_value = emission_color

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def assign_material(obj: bpy.types.Object, mat: bpy.types.Material) -> None:
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def apply_bevel(obj: bpy.types.Object, width: float = 0.008, segments: int = 3) -> None:
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(30)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def solidify(obj: bpy.types.Object, thickness: float = 0.012) -> None:
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new(name="Solidify", type="SOLIDIFY")
    mod.thickness = thickness
    bpy.ops.object.modifier_apply(modifier=mod.name)


def add_area_light(
    name: str,
    location,
    energy: float,
    size: float = 2.0,
    color=(1.0, 1.0, 1.0),
    rotation=None,
) -> bpy.types.Object:
    light_data = bpy.data.lights.new(name=name, type="AREA")
    light_data.energy = energy
    light_data.size = size
    light_data.color = color
    light = bpy.data.objects.new(name, light_data)
    bpy.context.collection.objects.link(light)
    light.location = Vector(location)
    if rotation:
        light.rotation_euler = Euler(rotation, "XYZ")
    return light


def setup_studio_lighting() -> None:
    """Professional soft studio lighting with cyan accent."""
    # Key (soft white)
    add_area_light(
        "KeyLight",
        location=(3.5, -4.0, 5.5),
        energy=450,
        size=3.5,
        color=(0.95, 0.97, 1.0),
        rotation=(math.radians(50), math.radians(15), math.radians(25)),
    )
    # Fill
    add_area_light(
        "FillLight",
        location=(-4.0, -2.0, 3.5),
        energy=180,
        size=4.0,
        color=(0.7, 0.85, 1.0),
        rotation=(math.radians(60), math.radians(-20), math.radians(-30)),
    )
    # Cyan rim / accent
    add_area_light(
        "CyanRim",
        location=(0.0, 3.5, 2.2),
        energy=220,
        size=2.5,
        color=(0.15, 0.75, 1.0),
        rotation=(math.radians(100), 0, math.radians(180)),
    )
    # Soft top
    add_area_light(
        "TopLight",
        location=(0.0, 0.0, 6.5),
        energy=120,
        size=5.0,
        color=(0.85, 0.9, 1.0),
        rotation=(0, 0, 0),
    )
    # Front fill — reveals server faces / LEDs
    add_area_light(
        "FrontFill",
        location=(0.4, -5.8, 2.0),
        energy=380,
        size=3.2,
        color=(0.92, 0.96, 1.0),
        rotation=(math.radians(78), 0, math.radians(5)),
    )

    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes = world.node_tree.nodes
    links = world.node_tree.links
    nodes.clear()
    bg = nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.012, 0.02, 0.035, 1.0)
    bg.inputs["Strength"].default_value = 0.35
    out = nodes.new("ShaderNodeOutputWorld")
    links.new(bg.outputs["Background"], out.inputs["Surface"])


def setup_isometric_camera(
    target=(0.0, 0.0, 1.0),
    distance: float = 9.0,
    elevation_deg: float = 35.264,
    azimuth_deg: float = 45.0,
) -> bpy.types.Object:
    """Classic isometric-style perspective camera."""
    elev = math.radians(elevation_deg)
    azim = math.radians(azimuth_deg)
    loc = Vector(
        (
            target[0] + distance * math.cos(elev) * math.sin(azim),
            target[1] - distance * math.cos(elev) * math.cos(azim),
            target[2] + distance * math.sin(elev),
        )
    )
    cam_data = bpy.data.cameras.new("IsoCamera")
    cam_data.lens = 50
    cam_data.clip_start = 0.1
    cam_data.clip_end = 200
    cam = bpy.data.objects.new("IsoCamera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = loc

    # Point at target
    direction = Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    bpy.context.scene.camera = cam
    return cam


def save_blend(path: Path) -> None:
    ensure_dirs(path.parent)
    bpy.ops.wm.save_as_mainfile(filepath=str(path))


def render_png(path: Path) -> None:
    ensure_dirs(path.parent)
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def export_glb(path: Path, *, selected_only: bool = False) -> None:
    """Export optimized binary glTF with embedded materials."""
    ensure_dirs(path.parent)
    # Prefer selecting mesh objects for a non-empty export
    if not selected_only:
        bpy.ops.object.select_all(action="DESELECT")
        for obj in bpy.context.scene.objects:
            if obj.type == "MESH":
                obj.select_set(True)
                bpy.context.view_layer.objects.active = obj

    kwargs = dict(
        filepath=str(path),
        export_format="GLB",
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_colors=True,
        export_cameras=False,
        export_lights=False,
        use_selection=True,
    )
    # Blender 5 may use slightly different kw names — try/fallback
    try:
        bpy.ops.export_scene.gltf(**kwargs)
    except TypeError:
        # Older / alternate signature
        bpy.ops.export_scene.gltf(
            filepath=str(path),
            export_format="GLB",
            use_selection=True,
            export_apply=True,
        )


def validate_glb(path: Path) -> dict:
    """Parse GLB header/JSON chunk and report mesh counts (stdlib only)."""
    import json
    import struct

    result = {
        "path": str(path),
        "exists": path.exists(),
        "size_bytes": path.stat().st_size if path.exists() else 0,
        "meshes": 0,
        "materials": 0,
        "nodes": 0,
        "accessors": 0,
        "ok": False,
        "error": None,
    }
    if not path.exists():
        result["error"] = "missing"
        return result
    try:
        with path.open("rb") as f:
            magic, version, length = struct.unpack("<4sII", f.read(12))
            if magic != b"glTF":
                result["error"] = f"bad magic {magic!r}"
                return result
            chunk_len, chunk_type = struct.unpack("<I4s", f.read(8))
            data = f.read(chunk_len)
            if chunk_type != b"JSON":
                result["error"] = f"expected JSON chunk, got {chunk_type!r}"
                return result
            doc = json.loads(data)
            result["meshes"] = len(doc.get("meshes", []))
            result["materials"] = len(doc.get("materials", []))
            result["nodes"] = len(doc.get("nodes", []))
            result["accessors"] = len(doc.get("accessors", []))
            result["ok"] = result["meshes"] > 0 and result["size_bytes"] > 1024
    except Exception as exc:
        result["error"] = str(exc)
    return result


def link_parent(child: bpy.types.Object, parent: bpy.types.Object) -> None:
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()
