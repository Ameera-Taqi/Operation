"""IDS/IPS — metallic cybersecurity shield with circuit traces and scan core on a layered stand."""

from __future__ import annotations

import math

from lib import modeling as G

DISPLAY = {"en": "IDS/IPS", "ar": "كشف ومنع التسلل"}


def shield_outline(w: float, h: float, n: int = 18) -> list[tuple[float, float]]:
    """Heater-shield silhouette in XZ, bottom point at z=0, clockwise from top-left."""
    hw = w / 2
    pts = []
    # Top edge with a gentle crown
    for i in range(n + 1):
        t = i / n
        x = -hw + t * w
        pts.append((x, h + 0.035 * math.sin(math.pi * t) - 0.02 * math.cos(2 * math.pi * t) + 0.02))
    # Right side: straight then curving to the point (quadratic Bézier)
    shoulder = h * 0.55
    pts.append((hw, shoulder))
    p0, p1, p2 = (hw, shoulder), (hw, h * 0.12), (0.0, 0.0)
    for i in range(1, n + 1):
        t = i / n
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0]
        z = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]
        pts.append((x, z))
    # Left side mirrored (skip duplicate bottom point)
    left = [(-x, z) for x, z in reversed(pts[n + 1 : -1])]
    pts.extend(left)
    # Clockwise when viewed from -Y requires reversing for outward normals; recalc fixes winding.
    return pts


def _stand(base: float) -> float:
    G.box("IDS_StandLow", (1.08, 0.78, 0.06), (0, 0.04, base + 0.03), "OMC_NavyMetal", bevel=0.014, seg=3)
    G.box("IDS_StandGlow", (1.04, 0.74, 0.012), (0, 0.04, base + 0.066), "OMC_CyanEmit", bevel=0.003)
    G.box("IDS_StandHigh", (0.88, 0.6, 0.05), (0, 0.04, base + 0.097), "OMC_MetalBlue", bevel=0.012, seg=3)
    G.torus("IDS_ScanRing", 0.36, 0.01, (0, 0.04, base + 0.126), "OMC_CyanEmit", seg_u=72, seg_v=8)
    G.torus("IDS_ScanRingOuter", 0.4, 0.006, (0, 0.04, base + 0.124), "OMC_Steel", seg_u=72, seg_v=8)
    return base + 0.122


def build() -> dict:
    plat = G.platform(1.5, 1.2)
    z = _stand(G.PLATFORM_HEIGHT)

    W, H = 0.86, 1.08
    sh = G.group("IDS_Shield", loc=(0, 0.02, z + 0.08), rot=(math.radians(-6), 0, 0))
    outline = shield_outline(W, H)
    G.prism_xz("IDS_ShieldBody", outline, 0.12, (0, 0, 0), "OMC_MetalBlue", bevel=0.022, seg=3, parent=sh)
    # Chrome border and navy inner plate (scaled about the shield center)
    cz = H * 0.5

    def scaled(s, dz=0.0):
        return [(x * s, cz + (zz - cz) * s + dz) for x, zz in outline]

    G.prism_xz("IDS_ShieldBorder", scaled(0.9, 0.01), 0.02, (0, -0.066, 0), "OMC_Steel", bevel=0.006, seg=2, parent=sh)
    G.prism_xz("IDS_ShieldInner", scaled(0.82, 0.015), 0.02, (0, -0.078, 0), "OMC_NavyMetal", bevel=0.006, seg=2, parent=sh)

    fy = -0.09
    # Central scan core: chip + rings
    core_z = cz + 0.06
    G.box("IDS_Chip", (0.2, 0.02, 0.2), (0, fy - 0.004, core_z), "OMC_Graphite", bevel=0.01, parent=sh)
    G.box("IDS_ChipFace", (0.12, 0.006, 0.12), (0, fy - 0.016, core_z), "OMC_MetalBlue", bevel=0.004, parent=sh)
    G.box("IDS_ChipEye", (0.05, 0.006, 0.05), (0, fy - 0.021, core_z), "OMC_CyanEmit", bevel=0.002, parent=sh)
    for k in range(5):
        t = -0.08 + k * 0.04
        for side, (dx, dz, size) in enumerate(((t, 0.115, (0.012, 0.01, 0.03)), (t, -0.115, (0.012, 0.01, 0.03)), (0.115, t, (0.03, 0.01, 0.012)), (-0.115, t, (0.03, 0.01, 0.012)))):
            G.box(f"IDS_ChipPin_{side}_{k}", size, (dx, fy - 0.002, core_z + dz), "OMC_Steel", bevel=0.002, seg=1, parent=sh)
    G.torus("IDS_CoreRing", 0.2, 0.008, (0, fy - 0.006, core_z), "OMC_CyanEmit", seg_u=64, seg_v=8, plane="XZ", parent=sh)
    G.torus("IDS_CoreRingOuter", 0.25, 0.005, (0, fy - 0.004, core_z), "OMC_Steel", seg_u=64, seg_v=8, plane="XZ", parent=sh)

    # Circuit traces radiating to the shield edge, with node pads
    traces = [
        ((-0.25, core_z + 0.0), (-0.3, core_z + 0.0), (-0.3, core_z + 0.24)),
        ((0.25, core_z + 0.0), (0.3, core_z + 0.0), (0.3, core_z + 0.24)),
        ((-0.18, core_z + 0.18), (-0.18, core_z + 0.33), None),
        ((0.18, core_z + 0.18), (0.18, core_z + 0.33), None),
        ((-0.18, core_z - 0.18), (-0.18, core_z - 0.3), (-0.08, core_z - 0.4)),
        ((0.18, core_z - 0.18), (0.18, core_z - 0.3), (0.08, core_z - 0.4)),
        ((0.0, core_z - 0.25), (0.0, core_z - 0.46), None),
    ]
    tw = 0.009
    for i, (a, b, c) in enumerate(traces):
        for j, (p, q) in enumerate(((a, b), (b, c)) if c else ((a, b),)):
            dx, dz = q[0] - p[0], q[1] - p[1]
            length = math.hypot(dx, dz)
            ang = math.atan2(dz, dx)
            G.box(
                f"IDS_Trace_{i}_{j}",
                (length + tw, 0.004, tw),
                ((p[0] + q[0]) / 2, fy - 0.003, (p[1] + q[1]) / 2),
                "OMC_CyanEmit",
                bevel=0,
                rot=(0, -ang, 0),
                parent=sh,
            )
        end = c or b
        G.cylinder(f"IDS_Pad_{i}", 0.018, 0.006, (end[0], fy - 0.003, end[1]), "OMC_Steel", seg=20, rot=(math.pi / 2, 0, 0), parent=sh)
        G.cylinder(f"IDS_PadDot_{i}", 0.008, 0.008, (end[0], fy - 0.005, end[1]), "OMC_LED_Cyan", seg=12, rot=(math.pi / 2, 0, 0), parent=sh)

    # Rear support struts
    for sx in (-1, 1):
        G.box(f"IDS_Strut_{sx}", (0.04, 0.04, 0.34), (sx * 0.22, 0.12, z + 0.16), "OMC_Steel", bevel=0.008, rot=(math.radians(18), 0, 0))
    top = z + 0.08 + H + 0.06
    return {"display": DISPLAY, "platform": plat, "top": round(top, 4), "camera_target_z": 0.78}
