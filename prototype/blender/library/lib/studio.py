"""
Identical studio for every asset preview: dark navy world, soft 4-light rig,
reflective dark floor, orthographic isometric camera, Cycles + AgX.
Everything here lives in the STUDIO collection and is never exported.
"""

from __future__ import annotations

import math

import bpy
from mathutils import Vector

from . import materials as M

PREVIEW_RES = (1400, 1400)
PREVIEW_ORTHO = 3.9
CAM_AZIMUTH = 35.0  # degrees from front (-Y) toward +X
CAM_ELEVATION = 30.0


def studio_collection() -> bpy.types.Collection:
    col = bpy.data.collections.get("STUDIO")
    if not col:
        col = bpy.data.collections.new("STUDIO")
        bpy.context.scene.collection.children.link(col)
    return col


def setup_render(res=PREVIEW_RES, samples: int = 96) -> None:
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    try:
        scene.view_settings.view_transform = "AgX"
        for look in ("AgX - Medium High Contrast", "Medium High Contrast", "None"):
            try:
                scene.view_settings.look = look
                break
            except TypeError:
                continue
    except TypeError:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = 0.0
    scene.cycles.max_bounces = 8
    scene.cycles.transparent_max_bounces = 12

    prefs = bpy.context.preferences.addons.get("cycles")
    if prefs:
        cp = prefs.preferences
        try:
            cp.compute_device_type = "METAL"
            cp.get_devices()
            for d in cp.devices:
                d.use = True
            scene.cycles.device = "GPU"
        except Exception:
            scene.cycles.device = "CPU"


def setup_world(color="#050E1A", strength: float = 0.6) -> None:
    world = bpy.data.worlds.new("OMC_StudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = M.srgb_to_linear(color)
    bg.inputs["Strength"].default_value = strength
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def _area(name, loc, target, energy, size, color):
    col = studio_collection()
    ld = bpy.data.lights.new(name, "AREA")
    ld.energy = energy
    ld.size = size
    ld.color = color
    obj = bpy.data.objects.new(name, ld)
    col.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    return obj


def setup_lights(scale: float = 1.0, center=(0, 0, 0.8)) -> None:
    s = scale
    c = Vector(center)
    # Key sits ~30° off the camera axis so flat metallic fronts don't mirror it straight back
    _area("STUDIO_Key", c + Vector((4.9, -2.3, 4.6)) * s, c, 820 * s * s, 3.6 * s, (0.96, 0.98, 1.0))
    _area("STUDIO_Fill", c + Vector((-4.4, -2.6, 2.8)) * s, c, 300 * s * s, 4.5 * s, (0.7, 0.84, 1.0))
    _area("STUDIO_RimCyan", c + Vector((-1.5, 4.5, 3.0)) * s, c, 300 * s * s, 3.0 * s, (0.2, 0.72, 1.0))
    # Large overhead softbox: gives the dark metals a readable reflection gradient
    _area("STUDIO_Top", c + Vector((0.6, -1.2, 6.0)) * s, c, 420 * s * s, 7.0 * s, (0.85, 0.92, 1.0))


def add_floor(size: float = 40.0) -> bpy.types.Object:
    me = bpy.data.meshes.new("STUDIO_Floor")
    h = size / 2
    me.from_pydata([(-h, -h, 0), (h, -h, 0), (h, h, 0), (-h, h, 0)], [], [(0, 1, 2, 3)])
    me.materials.append(M.get("STUDIO_Floor"))
    obj = bpy.data.objects.new("STUDIO_Floor", me)
    obj.location.z = -0.0005
    studio_collection().objects.link(obj)
    return obj


def setup_camera(target=(0, 0, 0.75), ortho_scale=PREVIEW_ORTHO, azimuth=CAM_AZIMUTH, elevation=CAM_ELEVATION, distance=14.0):
    el, az = math.radians(elevation), math.radians(azimuth)
    t = Vector(target)
    loc = t + Vector((math.cos(el) * math.sin(az), -math.cos(el) * math.cos(az), math.sin(el))) * distance
    cd = bpy.data.cameras.new("STUDIO_Camera")
    cd.type = "ORTHO"
    cd.ortho_scale = ortho_scale
    cd.clip_start = 0.1
    cd.clip_end = 200
    cam = bpy.data.objects.new("STUDIO_Camera", cd)
    studio_collection().objects.link(cam)
    cam.location = loc
    cam.rotation_euler = (t - loc).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    return cam


def build_preview_studio(target_z: float = 0.75, ortho_scale: float = PREVIEW_ORTHO) -> None:
    setup_render()
    setup_world()
    setup_lights()
    add_floor()
    setup_camera(target=(0, 0, target_z), ortho_scale=ortho_scale)


def render(path) -> None:
    bpy.context.scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
