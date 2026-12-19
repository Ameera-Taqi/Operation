"""Internet — translucent blue cloud with glowing core, orbit ring and chip-style pedestal."""

from __future__ import annotations

import math

from lib import modeling as G

DISPLAY = {"en": "Internet", "ar": "الإنترنت"}

CLOUD = [
    # (x, y, z, radius) relative to cloud center
    (-0.34, 0.0, -0.04, 0.27),
    (-0.12, 0.02, 0.1, 0.34),
    (0.16, -0.02, 0.16, 0.38),
    (0.4, 0.0, 0.0, 0.26),
    (0.0, 0.0, -0.1, 0.32),
    (0.22, 0.04, -0.1, 0.28),
    (-0.2, -0.04, -0.12, 0.26),
    (0.05, 0.12, 0.05, 0.3),
    (0.05, -0.12, 0.0, 0.3),
]


def _pedestal(base: float) -> float:
    s = 0.92
    G.box("NET_ChipBody", (s, s, 0.07), (0, 0, base + 0.035), "OMC_NavyMetal", bevel=0.014, seg=3)
    G.box("NET_ChipTop", (s - 0.1, s - 0.1, 0.014), (0, 0, base + 0.074), "OMC_MetalBlue", bevel=0.005)
    # Contact pins on all four sides
    for side in range(4):
        for k in range(7):
            t = -0.3 + k * 0.1
            if side in (0, 1):
                loc = (t, (s / 2 + 0.012) * (1 if side else -1), base + 0.03)
                size = (0.04, 0.024, 0.016)
            else:
                loc = ((s / 2 + 0.012) * (1 if side == 3 else -1), t, base + 0.03)
                size = (0.024, 0.04, 0.016)
            G.box(f"NET_Pin_{side}_{k}", size, loc, "OMC_Steel", bevel=0.003, seg=1)
    # Illuminated square frame + inner well
    z = base + 0.083
    fw = 0.56
    for name, size, loc in (
        ("F", (fw, 0.03, 0.008), (0, -fw / 2, z)),
        ("B", (fw, 0.03, 0.008), (0, fw / 2, z)),
        ("L", (0.03, fw, 0.008), (-fw / 2, 0, z)),
        ("R", (0.03, fw, 0.008), (fw / 2, 0, z)),
    ):
        G.box(f"NET_Frame_{name}", size, loc, "OMC_CyanEmit", bevel=0.002)
    G.box("NET_Well", (fw - 0.08, fw - 0.08, 0.01), (0, 0, z - 0.001), "OMC_Gap", bevel=0.003)
    G.box("NET_Core", (0.2, 0.2, 0.02), (0, 0, z + 0.004), "OMC_MetalBlue", bevel=0.006)
    # Circuit traces to the frame
    for a in range(4):
        ang = a * math.pi / 2
        cx, cy = math.cos(ang) * 0.17, math.sin(ang) * 0.17
        size = (0.14, 0.008, 0.004) if a % 2 == 0 else (0.008, 0.14, 0.004)
        G.box(f"NET_Trace_{a}", size, (cx, cy, z + 0.002), "OMC_BlueEmit", bevel=0)
    return base + 0.1


def build() -> dict:
    plat = G.platform(1.5, 1.5)
    top_ped = _pedestal(G.PLATFORM_HEIGHT)
    cz = top_ped + 0.88
    # Light column from the chip to the cloud
    G.cylinder("NET_Beam", 0.028, cz - top_ped - 0.2, (0, 0, top_ped + (cz - top_ped - 0.2) / 2), "OMC_CyanEmit", seg=20)
    G.cylinder("NET_BeamSleeve", 0.05, 0.1, (0, 0, top_ped + 0.05), "OMC_Steel", seg=28, bevel=0.01)
    # Translucent cloud shell + glowing inner core
    s = 1.32
    cloud = [(x * s, y * s, z * s, r * s) for x, y, z, r in CLOUD]
    G.metaball_mesh("NET_Cloud", cloud, (0, 0, cz), "OMC_CloudGlass", resolution=0.03)
    core = [(x * 0.6, y * 0.6, z * 0.6, r * 0.58) for x, y, z, r in cloud]
    G.metaball_mesh("NET_CloudCore", core, (0, 0, cz), "OMC_CloudCore", resolution=0.035)
    # Gently tilted orbit ring around the cloud with network nodes
    R = 0.74
    ring = G.group("NET_Orbit", loc=(0, 0, cz - 0.04), rot=(math.radians(16), math.radians(-10), 0))
    G.torus("NET_OrbitRing", R, 0.014, (0, 0, 0), "OMC_Steel", seg_u=128, seg_v=12, parent=ring)
    G.torus("NET_OrbitGlow", R + 0.03, 0.005, (0, 0, 0), "OMC_CyanEmit", seg_u=128, seg_v=6, parent=ring)
    for k, a in enumerate((0.5, 2.6, 4.4)):
        p = (math.cos(a) * R, math.sin(a) * R, 0)
        G.sphere(f"NET_Node_{k}", 0.04, p, "OMC_CyanEmit", parent=ring)
        G.torus(f"NET_NodeRing_{k}", 0.058, 0.008, p, "OMC_Steel", seg_u=24, seg_v=8, parent=ring)
    top = cz + 0.62
    return {"display": DISPLAY, "platform": plat, "top": round(top, 4), "camera_target_z": 0.85}
