"""
Reusable bmesh modeling utilities.

Conventions (Blender space, Z up):
  - 1 unit ≈ 1 m (stylized), platform base at z = 0, horizontal origin at platform center
  - Front of every asset faces -Y (exports to glTF +Z)
  - Smooth shading with sharp edges from angle → clean bevel highlights
"""

from __future__ import annotations

import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector

from . import materials as M

PLATFORM_HEIGHT = 0.125  # matches the approved Data Center platform
_COLLECTION: bpy.types.Collection | None = None
_ROOT: bpy.types.Object | None = None


# —— Scene scaffolding ——

def begin_asset(asset_id: str) -> bpy.types.Object:
    """Create the asset collection + root empty that everything parents to."""
    global _COLLECTION, _ROOT
    col = bpy.data.collections.new(f"ASSET_{asset_id}")
    bpy.context.scene.collection.children.link(col)
    _COLLECTION = col
    root = bpy.data.objects.new(f"{asset_id}", None)
    root.empty_display_type = "PLAIN_AXES"
    col.objects.link(root)
    _ROOT = root
    return root


def root() -> bpy.types.Object:
    return _ROOT


def _link(obj: bpy.types.Object, parent: bpy.types.Object | None = None) -> bpy.types.Object:
    _COLLECTION.objects.link(obj)
    obj.parent = parent or _ROOT
    return obj


def group(name: str, loc=(0, 0, 0), rot=(0, 0, 0), parent=None) -> bpy.types.Object:
    """Empty used as a local transform for sub-assemblies."""
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.1
    e.location = loc
    e.rotation_euler = rot
    return _link(e, parent)


# —— bmesh helpers ——

def _bevel(bm: bmesh.types.BMesh, width: float, segments: int, angle_deg: float = 30.0) -> None:
    if width <= 0:
        return
    edges = [e for e in bm.edges if e.is_manifold and e.calc_face_angle(0.0) > math.radians(angle_deg)]
    if edges:
        bmesh.ops.bevel(
            bm,
            geom=edges,
            offset=width,
            offset_type="OFFSET",
            segments=segments,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )


def _finish(name, bm, mat, loc, rot, parent, smooth_angle=32.0) -> bpy.types.Object:
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    try:
        me.set_sharp_from_angle(angle=math.radians(smooth_angle))
    except (AttributeError, TypeError):
        pass
    if mat is not None:
        me.materials.append(mat if isinstance(mat, bpy.types.Material) else M.get(mat))
    obj = bpy.data.objects.new(name, me)
    obj.location = loc
    obj.rotation_euler = rot
    return _link(obj, parent)


def box(name, size, loc, mat, bevel=0.006, seg=2, rot=(0, 0, 0), parent=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    _bevel(bm, min(bevel, min(size) * 0.45), seg)
    return _finish(name, bm, mat, loc, rot, parent)


def cylinder(name, r, h, loc, mat, seg=48, bevel=0.0, bevel_seg=2, r2=None, rot=(0, 0, 0), parent=None):
    """Z-aligned cylinder / cone centered at loc."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h
    )
    _bevel(bm, min(bevel, h * 0.45), bevel_seg, angle_deg=40)
    return _finish(name, bm, mat, loc, rot, parent)


def sphere(name, r, loc, mat, seg=24, rings=12, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    return _finish(name, bm, mat, loc, (0, 0, 0), parent, smooth_angle=80)


def lathe(name, profile, loc, mat, seg=64, rot=(0, 0, 0), parent=None, smooth_angle=40):
    """Revolve a (radius, z) profile around Z. Profile should start/end on the axis to close."""
    bm = bmesh.new()
    verts = [bm.verts.new((r, 0.0, z)) for r, z in profile]
    edges = [bm.edges.new((verts[i], verts[i + 1])) for i in range(len(verts) - 1)]
    bmesh.ops.spin(
        bm,
        geom=verts + edges,
        cent=(0, 0, 0),
        axis=(0, 0, 1),
        angle=math.tau,
        steps=seg,
        use_merge=True,
    )
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(name, bm, mat, loc, rot, parent, smooth_angle=smooth_angle)


def prism_xz(name, pts, depth, loc, mat, bevel=0.01, seg=2, rot=(0, 0, 0), parent=None):
    """Extrude a closed outline in the XZ plane (front-facing) along +Y by `depth` (centered)."""
    bm = bmesh.new()
    verts = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]
    face = bm.faces.new(verts)
    ret = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, depth, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _bevel(bm, bevel, seg)
    return _finish(name, bm, mat, loc, rot, parent)


def prism_xy(name, pts, height, loc, mat, bevel=0.01, seg=2, rot=(0, 0, 0), parent=None):
    """Extrude a closed outline in the XY plane (footprint) up along +Z by `height`."""
    bm = bmesh.new()
    verts = [bm.verts.new((x, y, 0.0)) for x, y in pts]
    face = bm.faces.new(verts)
    ret = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=moved, vec=(0, 0, height))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    _bevel(bm, bevel, seg)
    return _finish(name, bm, mat, loc, rot, parent)


def torus(name, R, r, loc, mat, seg_u=64, seg_v=14, arc=math.tau, plane="XY", rot=(0, 0, 0), parent=None):
    """Torus (or arc of one). plane='XY' lies flat; plane='XZ' stands facing -Y, arc starts at +X going up."""
    bm = bmesh.new()
    closed = abs(arc - math.tau) < 1e-6
    nu = seg_u if closed else seg_u + 1
    rings = []
    for i in range(nu):
        u = arc * i / seg_u
        cu, su = math.cos(u), math.sin(u)
        ring = []
        for j in range(seg_v):
            v = math.tau * j / seg_v
            rad = R + r * math.cos(v)
            off = r * math.sin(v)
            if plane == "XY":
                co = (rad * cu, rad * su, off)
            else:
                co = (rad * cu, off, rad * su)
            ring.append(bm.verts.new(co))
        rings.append(ring)
    for i in range(nu if closed else nu - 1):
        a, b = rings[i], rings[(i + 1) % nu]
        for j in range(seg_v):
            bm.faces.new((a[j], b[j], b[(j + 1) % seg_v], a[(j + 1) % seg_v]))
    if not closed:
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(name, bm, mat, loc, rot, parent, smooth_angle=70)


def metaball_mesh(name, balls, loc, mat, resolution=0.035, parent=None):
    """balls: [(x, y, z, radius)] → converted smooth mesh."""
    mb = bpy.data.metaballs.new(name + "_mb")
    mb.resolution = resolution
    mb.render_resolution = resolution
    mb.threshold = 0.6
    for x, y, z, rad in balls:
        el = mb.elements.new()
        el.co = (x, y, z)
        el.radius = rad
    obj = bpy.data.objects.new(name, mb)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.update()
    for o in bpy.context.selected_objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    mesh_obj = bpy.context.view_layer.objects.active
    mesh_obj.name = name
    me = mesh_obj.data
    for p in me.polygons:
        p.use_smooth = True
    me.materials.clear()
    me.materials.append(M.get(mat) if isinstance(mat, str) else mat)
    for c in list(mesh_obj.users_collection):
        c.objects.unlink(mesh_obj)
    mesh_obj.location = loc
    _link(mesh_obj, parent)
    return mesh_obj


# —— Standard platform ——

def platform(width: float, depth: float, prefix: str = "Platform") -> dict:
    """
    Standard illuminated rectangular platform (total height = PLATFORM_HEIGHT):
      body slab → recessed cyan side band → dark top plate with inset cyan perimeter line.
    Returns rim info for anchors.
    """
    h = PLATFORM_HEIGHT
    box(f"{prefix}_Body", (width, depth, 0.092), (0, 0, 0.046), "OMC_PlatformBody", bevel=0.018, seg=3)
    box(f"{prefix}_GlowBand", (width - 0.024, depth - 0.024, 0.016), (0, 0, 0.1), "OMC_PlatformEdge", bevel=0.004)
    box(f"{prefix}_Top", (width, depth, 0.018), (0, 0, h - 0.009), "OMC_PlatformTop", bevel=0.008, seg=2)
    inset = 0.055
    line = 0.016
    iw, idp = width - 2 * inset, depth - 2 * inset
    z = h + 0.0015
    box(f"{prefix}_RimLine_F", (iw, line, 0.004), (0, -idp / 2, z), "OMC_PlatformEdge", bevel=0)
    box(f"{prefix}_RimLine_B", (iw, line, 0.004), (0, idp / 2, z), "OMC_PlatformEdge", bevel=0)
    box(f"{prefix}_RimLine_L", (line, idp - line, 0.004), (-iw / 2, 0, z), "OMC_PlatformEdge", bevel=0)
    box(f"{prefix}_RimLine_R", (line, idp - line, 0.004), (iw / 2, 0, z), "OMC_PlatformEdge", bevel=0)
    # Corner feet (subtle, dark)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(
                f"{prefix}_Foot_{'L' if sx < 0 else 'R'}{'F' if sy < 0 else 'B'}",
                (0.12, 0.12, 0.012),
                (sx * (width / 2 - 0.1), sy * (depth / 2 - 0.1), 0.006),
                "OMC_Gap",
                bevel=0.003,
            )
    return {"width": width, "depth": depth, "height": h}


def add_anchors(plat: dict, top_z: float) -> dict:
    """Connection anchors: platform rim midpoints at top height + asset top."""
    w, d, h = plat["width"], plat["depth"], plat["height"]
    pts = {
        "front": (0.0, -d / 2, h),
        "back": (0.0, d / 2, h),
        "left": (-w / 2, 0.0, h),
        "right": (w / 2, 0.0, h),
        "top": (0.0, 0.0, top_z),
        "center": (0.0, 0.0, h),
    }
    for key, co in pts.items():
        e = bpy.data.objects.new(f"ANCHOR_{key}", None)
        e.empty_display_size = 0.08
        e.location = co
        _link(e)
    return pts


# —— Small detail helpers ——

def led_row(prefix, start, count, step, size, mats, parent=None, seed=1):
    """Row of small LEDs along X. `mats` is a list of material names cycled pseudo-randomly."""
    rnd = random.Random(seed)
    for i in range(count):
        x = start[0] + i * step
        box(f"{prefix}_{i:02d}", size, (x, start[1], start[2]), rnd.choice(mats), bevel=0.0015, seg=1, parent=parent)


def screen_ui(prefix, w, h, loc, parent=None, seed=3, depth_axis="Y", face_sign=-1):
    """
    Emissive interface detail on a screen face (no text): header bar, sidebar,
    card blocks and a mini bar chart. Laid out in the XZ plane at `loc` (center).
    """
    rnd = random.Random(seed)
    x0, y0, z0 = loc
    t = 0.002
    y = y0 + face_sign * 0.002

    def quad(n, cx, cz, qw, qh, mat):
        box(f"{prefix}_{n}", (qw, t, qh), (x0 + cx, y, z0 + cz), mat, bevel=0, parent=parent)

    quad("Header", 0, h / 2 - h * 0.07, w * 0.94, h * 0.06, "OMC_ScreenUI2")
    quad("Sidebar", -w / 2 + w * 0.09, -h * 0.04, w * 0.1, h * 0.74, "OMC_ScreenUI2")
    # Cards
    cw = w * 0.22
    for i in range(3):
        quad(f"Card{i}", -w * 0.24 + i * (cw + w * 0.03), h * 0.2, cw, h * 0.16, "OMC_ScreenUI" if i == 0 else "OMC_ScreenUI2")
    # Mini chart bars
    n = 9
    bw = w * 0.04
    for i in range(n):
        bh = h * (0.08 + rnd.random() * 0.3)
        quad(f"Bar{i}", -w * 0.26 + i * bw * 1.6, -h * 0.36 + bh / 2, bw, bh, "OMC_ScreenUI")
    # Line strip / list rows
    for i in range(3):
        quad(f"Row{i}", w * 0.26, -h * 0.12 - i * h * 0.09, w * 0.3, h * 0.025, "OMC_ScreenUI2")


def look_rot(direction: Vector) -> tuple:
    """Euler rotation turning -Y (asset front) toward `direction` on the ground plane."""
    ang = math.atan2(direction.x, -direction.y)
    return (0.0, 0.0, ang)
