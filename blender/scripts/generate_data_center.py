"""
Generate a professional Data Center asset (3 detailed server racks + cyan platform).

Run via Blender CLI:
  /Applications/Blender.app/Contents/MacOS/Blender --background \\
    --python blender/scripts/generate_data_center.py

Outputs (does not touch dashboard / Three.js assets):
  blender/assets/data_center/data_center_v01.blend
  blender/renders/data_center_v01.png
  blender/exports/data_center_v01.glb
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

# Allow importing pipeline helpers when run as a Blender script
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from pipeline.common import (  # noqa: E402
    ASSETS_DIR,
    EXPORTS_DIR,
    RENDERS_DIR,
    apply_bevel,
    assign_material,
    clear_scene,
    ensure_dirs,
    export_glb,
    principled_material,
    render_png,
    save_blend,
    set_cycles,
    setup_isometric_camera,
    setup_studio_lighting,
    validate_glb,
)


# —— Palette (command-center) ——
DARK_NAVY = (0.03, 0.055, 0.09, 1.0)
METAL_BLUE = (0.06, 0.10, 0.16, 1.0)
METAL_DARK = (0.02, 0.03, 0.05, 1.0)
CYAN = (0.15, 0.77, 1.0, 1.0)
LED_GREEN = (0.2, 0.95, 0.45, 1.0)
LED_AMBER = (1.0, 0.65, 0.15, 1.0)
LED_BLUE = (0.2, 0.55, 1.0, 1.0)


def _cube(name: str, size, location, mat=None) -> bpy.types.Object:
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = Vector(size)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        assign_material(obj, mat)
    return obj


def _cylinder(name: str, radius: float, depth: float, location, mat=None, vertices: int = 24):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=depth,
        location=location,
    )
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        assign_material(obj, mat)
    return obj


def build_materials() -> dict:
    return {
        "chassis": principled_material(
            "DC_Chassis",
            base_color=METAL_DARK,
            metallic=0.92,
            roughness=0.22,
        ),
        "panel": principled_material(
            "DC_Panel",
            base_color=(0.10, 0.16, 0.24, 1.0),
            metallic=0.85,
            roughness=0.32,
        ),
        "server": principled_material(
            "DC_ServerUnit",
            base_color=(0.07, 0.11, 0.17, 1.0),
            metallic=0.78,
            roughness=0.38,
        ),
        "gap": principled_material(
            "DC_Gap",
            base_color=(0.005, 0.008, 0.012, 1.0),
            metallic=0.2,
            roughness=0.7,
        ),
        "vent": principled_material(
            "DC_Vent",
            base_color=(0.008, 0.01, 0.018, 1.0),
            metallic=0.35,
            roughness=0.6,
        ),
        "cyan_emissive": principled_material(
            "DC_CyanEmissive",
            base_color=(0.02, 0.05, 0.08, 1.0),
            metallic=0.2,
            roughness=0.25,
            emission_color=CYAN,
            emission_strength=18.0,
        ),
        "led_green": principled_material(
            "DC_LED_Green",
            base_color=(0.02, 0.05, 0.02, 1.0),
            metallic=0.1,
            roughness=0.2,
            emission_color=LED_GREEN,
            emission_strength=28.0,
        ),
        "led_amber": principled_material(
            "DC_LED_Amber",
            base_color=(0.05, 0.03, 0.01, 1.0),
            metallic=0.1,
            roughness=0.2,
            emission_color=LED_AMBER,
            emission_strength=22.0,
        ),
        "led_blue": principled_material(
            "DC_LED_Blue",
            base_color=(0.02, 0.03, 0.08, 1.0),
            metallic=0.1,
            roughness=0.2,
            emission_color=LED_BLUE,
            emission_strength=24.0,
        ),
        "platform": principled_material(
            "DC_Platform",
            base_color=(0.025, 0.05, 0.08, 1.0),
            metallic=0.9,
            roughness=0.25,
            emission_color=CYAN,
            emission_strength=2.2,
        ),
        "platform_edge": principled_material(
            "DC_PlatformEdge",
            base_color=(0.02, 0.04, 0.07, 1.0),
            metallic=0.85,
            roughness=0.2,
            emission_color=CYAN,
            emission_strength=6.0,
        ),
    }


def build_server_unit(
    parent: bpy.types.Object,
    mats: dict,
    index: int,
    z: float,
    *,
    width: float = 0.48,
    depth: float = 0.72,
    height: float = 0.078,
    front_y: float = 0.28,
    rack_half_w: float = 0.31,
) -> None:
    """Single 1U-style server sled with vents + LEDs on an exposed front face."""
    # Center unit so its front face sits at front_y (outside open chassis)
    cy = front_y - depth / 2
    unit = _cube(
        f"{parent.name}_Server_{index:02d}",
        (width, depth, height),
        (0.0, cy, z),
        mats["server"],
    )
    apply_bevel(unit, width=0.004, segments=2)
    unit.parent = parent

    face_y = front_y + 0.002

    # Front faceplate (slightly brighter panel so units read as distinct)
    face = _cube(
        f"{parent.name}_Face_{index:02d}",
        (width * 0.96, 0.014, height * 0.9),
        (0.0, face_y, z),
        mats["panel"],
    )
    apply_bevel(face, width=0.002, segments=2)
    face.parent = parent

    # Cyan / blue accent strip across face
    strip = _cube(
        f"{parent.name}_Strip_{index:02d}",
        (width * 0.78, 0.01, height * 0.22),
        (0.0, face_y + 0.01, z - height * 0.15),
        mats["cyan_emissive"] if index % 3 == 0 else mats["led_blue"],
    )
    strip.parent = parent

    # Status LEDs (right side of front) — oversized for preview readability
    for li, (led_mat, ox) in enumerate(
        (
            (mats["led_green"], width * 0.32),
            (mats["led_amber"] if index % 5 == 0 else mats["led_green"], width * 0.38),
            (mats["led_blue"], width * 0.44),
        )
    ):
        led = _cube(
            f"{parent.name}_LED_{index:02d}_{li}",
            (0.022, 0.014, 0.022),
            (ox, face_y + 0.016, z + height * 0.12),
            led_mat,
        )
        led.parent = parent

    # Handle bar
    handle = _cube(
        f"{parent.name}_Handle_{index:02d}",
        (0.10, 0.016, 0.02),
        (-width * 0.36, face_y + 0.016, z),
        mats["chassis"],
    )
    handle.parent = parent

    # Vent slots (front left)
    for vi in range(7):
        slot = _cube(
            f"{parent.name}_Vent_{index:02d}_{vi}",
            (0.05, 0.007, 0.012),
            (-width * 0.18 + vi * 0.032, face_y + 0.008, z + height * 0.08),
            mats["vent"],
        )
        slot.parent = parent

    # Dark gap strip below unit — readable U-bay separation
    gap = _cube(
        f"{parent.name}_Gap_{index:02d}",
        (width * 0.98, 0.022, 0.02),
        (0.0, face_y - 0.01, z - height / 2 - 0.014),
        mats["gap"],
    )
    gap.parent = parent

    # Side bay grooves — readable in isometric side silhouette
    for side, sx in (("L", -rack_half_w - 0.002), ("R", rack_half_w + 0.002)):
        groove = _cube(
            f"{parent.name}_SideGroove_{side}_{index:02d}",
            (0.012, depth * 0.85, 0.016),
            (sx, cy, z - height / 2 - 0.006),
            mats["gap"],
        )
        groove.parent = parent
        accent = _cube(
            f"{parent.name}_SideAccent_{side}_{index:02d}",
            (0.008, depth * 0.55, height * 0.2),
            (sx, cy + depth * 0.1, z),
            mats["cyan_emissive"] if index % 4 == 0 else mats["led_blue"],
        )
        accent.parent = parent


def build_rack(name: str, mats: dict, x: float) -> bpy.types.Object:
    """Open-front rack cabinet so populated server faces stay visible."""
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    empty.location = (x, 0.0, 0.0)

    # Shallower depth so isometric silhouette favors the populated front
    w, d, h = 0.62, 0.58, 2.05
    z0 = 0.08
    mid_z = z0 + h / 2
    panel_t = 0.028
    front_plane = d / 2 - 0.015

    # Back panel
    back = _cube(
        f"{name}_Back",
        (w, panel_t, h),
        (0.0, -d / 2 + panel_t / 2, mid_z),
        mats["chassis"],
    )
    apply_bevel(back, width=0.006, segments=3)
    back.parent = empty

    # Left / right side panels — stop short of front so bay stays open
    side_d = d - 0.08
    for side, sx in (("L", -w / 2 + panel_t / 2), ("R", w / 2 - panel_t / 2)):
        side_p = _cube(
            f"{name}_Side_{side}",
            (panel_t, side_d, h),
            (sx, -0.04, mid_z),
            mats["chassis"],
        )
        apply_bevel(side_p, width=0.006, segments=3)
        side_p.parent = empty

    # Floor + ceiling of cabinet
    floor = _cube(
        f"{name}_Floor",
        (w - panel_t * 2, d - panel_t, panel_t),
        (0.0, -panel_t / 2, z0 + panel_t / 2),
        mats["panel"],
    )
    floor.parent = empty
    ceiling = _cube(
        f"{name}_Ceiling",
        (w - panel_t * 2, d - panel_t, panel_t),
        (0.0, -panel_t / 2, z0 + h - panel_t / 2),
        mats["panel"],
    )
    ceiling.parent = empty

    # Front perimeter frame (open bay)
    frame_d = 0.045
    for label, size, loc in (
        ("FrameTop", (w * 0.98, frame_d, 0.055), (0.0, front_plane, z0 + h - 0.03)),
        ("FrameBot", (w * 0.98, frame_d, 0.055), (0.0, front_plane, z0 + 0.04)),
        ("FrameL", (0.05, frame_d, h * 0.94), (-w / 2 + 0.035, front_plane, mid_z)),
        ("FrameR", (0.05, frame_d, h * 0.94), (w / 2 - 0.035, front_plane, mid_z)),
    ):
        fr = _cube(f"{name}_{label}", size, loc, mats["panel"])
        apply_bevel(fr, width=0.004, segments=2)
        fr.parent = empty

    # Mounting rails inside (visible through open front)
    for side, sx in (("L", -w / 2 + 0.07), ("R", w / 2 - 0.07)):
        rail = _cube(
            f"{name}_Rail_{side}",
            (0.03, d * 0.75, h * 0.9),
            (sx, -0.04, mid_z),
            mats["panel"],
        )
        apply_bevel(rail, width=0.003, segments=2)
        rail.parent = empty

    # Top cap with cyan emissive edge
    top = _cube(
        f"{name}_Top",
        (w + 0.03, d + 0.03, 0.045),
        (0.0, 0.0, z0 + h + 0.02),
        mats["cyan_emissive"],
    )
    apply_bevel(top, width=0.007, segments=3)
    top.parent = empty

    # Bottom plinth feet
    for fx in (-0.2, 0.2):
        for fy in (-0.28, 0.28):
            foot = _cylinder(
                f"{name}_Foot_{fx}_{fy}",
                radius=0.035,
                depth=0.06,
                location=(fx, fy, 0.04),
                mat=mats["panel"],
                vertices=16,
            )
            foot.parent = empty

    # Vertical LED spine on front-right post
    spine = _cube(
        f"{name}_LEDSpine",
        (0.02, 0.012, h * 0.88),
        (w * 0.42, front_plane + 0.03, mid_z),
        mats["cyan_emissive"],
    )
    spine.parent = empty

    # Populate dense server stack — faces sit just past front frame
    units = 18
    start_z = z0 + 0.14
    step = 0.100
    unit_front = front_plane + 0.035
    for i in range(units):
        build_server_unit(
            empty,
            mats,
            i,
            start_z + i * step,
            width=0.50,
            depth=0.50,
            front_y=unit_front,
            rack_half_w=w / 2,
        )

    # Rear cable tray hint
    tray = _cube(
        f"{name}_CableTray",
        (w * 0.7, 0.08, 0.12),
        (0.0, -d / 2 + 0.06, z0 + h * 0.82),
        mats["panel"],
    )
    tray.parent = empty

    return empty


def build_platform(mats: dict) -> bpy.types.Object:
    """Illuminated beveled cyan platform under the racks."""
    empty = bpy.data.objects.new("DataCenter_Platform", None)
    bpy.context.collection.objects.link(empty)

    base = _cube(
        "Platform_Base",
        (2.55, 1.55, 0.1),
        (0.0, 0.0, 0.05),
        mats["platform"],
    )
    apply_bevel(base, width=0.025, segments=5)
    base.parent = empty

    # Emissive edge ring (slightly larger inset slab)
    edge = _cube(
        "Platform_Edge",
        (2.62, 1.62, 0.03),
        (0.0, 0.0, 0.11),
        mats["platform_edge"],
    )
    apply_bevel(edge, width=0.02, segments=4)
    edge.parent = empty

    # Inner glow plate
    glow = _cube(
        "Platform_Glow",
        (2.35, 1.35, 0.015),
        (0.0, 0.0, 0.12),
        mats["cyan_emissive"],
    )
    glow.parent = empty

    return empty


def build_data_center() -> bpy.types.Object:
    root = bpy.data.objects.new("DataCenter_Root", None)
    bpy.context.collection.objects.link(root)

    mats = build_materials()
    platform = build_platform(mats)
    platform.parent = root

    spacing = 0.78
    for i, x in enumerate((-spacing, 0.0, spacing)):
        rack = build_rack(f"ServerRack_{i + 1}", mats, x)
        rack.parent = root

    return root


def main() -> None:
    ensure_dirs(ASSETS_DIR / "data_center", RENDERS_DIR, EXPORTS_DIR)

    clear_scene()
    set_cycles(samples=192, use_gpu=True)
    # Slight exposure lift so dark metallic bay detail reads in PNG preview
    bpy.context.scene.view_settings.exposure = 0.35

    root = build_data_center()
    setup_studio_lighting()
    # Slightly more frontal isometric so front LEDs / vents read clearly
    setup_isometric_camera(
        target=(0.0, 0.15, 1.0),
        distance=6.4,
        elevation_deg=22.0,
        azimuth_deg=18.0,
    )

    blend_path = ASSETS_DIR / "data_center" / "data_center_v01.blend"
    render_path = RENDERS_DIR / "data_center_v01.png"
    glb_path = EXPORTS_DIR / "data_center_v01.glb"

    # Select only mesh children of Data Center for export
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.context.scene.objects:
        if obj.type == "MESH":
            obj.select_set(True)

    save_blend(blend_path)
    print(f"[ok] Saved blend: {blend_path}")

    render_png(render_path)
    print(f"[ok] Rendered: {render_path}")

    export_glb(glb_path, selected_only=True)
    print(f"[ok] Exported GLB: {glb_path}")

    stats = validate_glb(glb_path)
    print(f"[validate] {stats}")
    if not stats.get("ok"):
        raise SystemExit(
            f"GLB validation failed: meshes={stats.get('meshes')} size={stats.get('size_bytes')} err={stats.get('error')}"
        )

    print("[done] Data Center asset pipeline complete.")


if __name__ == "__main__":
    main()
