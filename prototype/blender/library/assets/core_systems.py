"""Core Systems — two enterprise server cabinets with perforated doors and overhead cable ladder."""

from __future__ import annotations

import random

from lib import modeling as G

DISPLAY = {"en": "Core Systems", "ar": "الأنظمة الأساسية"}

W, D, H = 0.64, 0.74, 1.86


def _cabinet(idx: int, x: float, base: float) -> None:
    g = G.group(f"Cabinet_{idx}", loc=(x, 0, base))
    rnd = random.Random(10 + idx)
    fy = -D / 2

    G.box(f"Cab{idx}_Plinth", (W - 0.02, D - 0.02, 0.06), (0, 0, 0.03), "OMC_Graphite", bevel=0.008, parent=g)
    for sx in (-1, 1):
        G.box(f"Cab{idx}_Side_{sx}", (0.035, D, H), (sx * (W / 2 - 0.0175), 0, 0.06 + H / 2), "OMC_NavyMetal", bevel=0.01, parent=g)
        # Side panel grooves + recessed handle
        for k in range(3):
            G.box(
                f"Cab{idx}_SideGroove_{sx}_{k}",
                (0.004, D - 0.16, 0.008),
                (sx * (W / 2 + 0.0005), 0, 0.06 + 0.35 + k * 0.55),
                "OMC_Gap",
                bevel=0,
                parent=g,
            )
        G.box(f"Cab{idx}_SideAccent_{sx}", (0.006, 0.012, H - 0.2), (sx * (W / 2 + 0.002), fy + 0.03, 0.06 + H / 2), "OMC_CyanEmit", bevel=0, parent=g)
    G.box(f"Cab{idx}_Back", (W - 0.07, 0.03, H), (0, D / 2 - 0.015, 0.06 + H / 2), "OMC_NavyMetal", bevel=0.006, parent=g)
    G.box(f"Cab{idx}_Roof", (W, D, 0.05), (0, 0, 0.06 + H + 0.025), "OMC_NavyMetal", bevel=0.012, parent=g)
    G.box(f"Cab{idx}_Cap", (W + 0.02, D + 0.02, 0.035), (0, 0, 0.06 + H + 0.067), "OMC_MetalBlue", bevel=0.012, seg=3, parent=g)
    G.box(f"Cab{idx}_CapLine", (W - 0.06, 0.008, 0.008), (0, fy - 0.011, 0.06 + H + 0.067), "OMC_CyanEmit", bevel=0, parent=g)
    # Roof vent fans
    for k, yy in enumerate((-0.15, 0.15)):
        G.torus(f"Cab{idx}_Fan_{k}", 0.1, 0.008, (0, yy, 0.06 + H + 0.086), "OMC_Steel", seg_u=40, seg_v=8, parent=g)
        G.cylinder(f"Cab{idx}_FanCore_{k}", 0.09, 0.006, (0, yy, 0.06 + H + 0.084), "OMC_Gap", seg=40, parent=g)
        G.cylinder(f"Cab{idx}_FanHub_{k}", 0.025, 0.012, (0, yy, 0.06 + H + 0.088), "OMC_MetalBlue", seg=24, parent=g)

    # Server units inside (visible through door perforation)
    units = 16
    uz0 = 0.14
    pitch = (H - 0.2) / units
    for u in range(units):
        z = uz0 + u * pitch + pitch / 2
        G.box(f"Cab{idx}_Unit_{u}", (W - 0.1, 0.03, pitch - 0.012), (0, fy + 0.09, z), "OMC_Graphite", bevel=0.003, parent=g)
        G.box(f"Cab{idx}_UnitStrip_{u}", (W * 0.42, 0.004, 0.006), (-0.06, fy + 0.073, z - pitch * 0.18), "OMC_BlueEmit", bevel=0, parent=g)
        for j in range(3):
            mat = rnd.choice(["OMC_LED_Green", "OMC_LED_Green", "OMC_LED_Cyan", "OMC_LED_Green"])
            G.box(f"Cab{idx}_UnitLED_{u}_{j}", (0.014, 0.004, 0.01), (0.17 + j * 0.03, fy + 0.073, z + 0.01), mat, bevel=0, parent=g)

    # Door frame
    dz = 0.06 + H / 2
    dy = fy + 0.01
    G.box(f"Cab{idx}_DoorTop", (W - 0.06, 0.03, 0.08), (0, dy, 0.06 + H - 0.04), "OMC_MetalBlue", bevel=0.008, parent=g)
    G.box(f"Cab{idx}_DoorBot", (W - 0.06, 0.03, 0.1), (0, dy, 0.06 + 0.05), "OMC_MetalBlue", bevel=0.008, parent=g)
    for sx in (-1, 1):
        G.box(f"Cab{idx}_DoorStile_{sx}", (0.045, 0.03, H - 0.02), (sx * (W / 2 - 0.055), dy, dz), "OMC_MetalBlue", bevel=0.008, parent=g)
    # Perforated slats
    slats = 34
    sz0 = 0.06 + 0.11
    span = H - 0.2
    for s in range(slats):
        z = sz0 + (s + 0.5) * span / slats
        G.box(f"Cab{idx}_Slat_{s}", (W - 0.15, 0.012, span / slats * 0.42), (0, dy - 0.004, z), "OMC_NavyMetal", bevel=0.002, seg=1, parent=g)
    # Status display + handle + LED spine
    G.box(f"Cab{idx}_Display", (0.2, 0.01, 0.045), (-0.05, dy - 0.017, 0.06 + H - 0.04), "OMC_Screen", bevel=0.003, parent=g)
    G.box(f"Cab{idx}_DisplayUI", (0.12, 0.004, 0.012), (-0.08, dy - 0.023, 0.06 + H - 0.035), "OMC_ScreenUI", bevel=0, parent=g)
    G.box(f"Cab{idx}_DisplayLED", (0.012, 0.004, 0.012), (0.085, dy - 0.023, 0.06 + H - 0.04), "OMC_LED_Green", bevel=0, parent=g)
    G.box(f"Cab{idx}_HandleMount", (0.03, 0.02, 0.26), (W / 2 - 0.055, dy - 0.022, dz), "OMC_Graphite", bevel=0.005, parent=g)
    G.box(f"Cab{idx}_Handle", (0.016, 0.03, 0.22), (W / 2 - 0.055, dy - 0.04, dz), "OMC_Steel", bevel=0.006, seg=3, parent=g)
    G.box(f"Cab{idx}_Spine", (0.008, 0.006, H - 0.28), (-W / 2 + 0.055, dy - 0.017, dz), "OMC_CyanEmit", bevel=0, parent=g)
    # Feet
    for sx in (-1, 1):
        for sy in (-1, 1):
            G.cylinder(f"Cab{idx}_Foot_{sx}{sy}", 0.025, 0.02, (sx * (W / 2 - 0.06), sy * (D / 2 - 0.06), 0.0), "OMC_Steel", seg=20, parent=g)


def build() -> dict:
    plat = G.platform(1.86, 1.26)
    base = G.PLATFORM_HEIGHT + 0.01
    gap = 0.07
    xs = (-(W + gap) / 2, (W + gap) / 2)
    for i, x in enumerate(xs):
        _cabinet(i, x, base)

    # Overhead cable ladder spanning both cabinets
    top = base + 0.06 + H + 0.085
    lz = top + 0.13
    span = 2 * W + gap
    for sy in (-1, 1):
        G.box(f"Ladder_Rail_{sy}", (span, 0.018, 0.04), (0, sy * 0.13, lz), "OMC_MetalBlue", bevel=0.004)
    for k in range(9):
        G.box(f"Ladder_Rung_{k}", (0.016, 0.26, 0.012), (-span / 2 + 0.05 + k * (span - 0.1) / 8, 0, lz - 0.012), "OMC_Graphite", bevel=0.002)
    for sx in (-1, 1):
        G.box(f"Ladder_Post_{sx}", (0.022, 0.022, 0.13), (sx * (span / 2 - 0.08), 0, top + 0.065), "OMC_Graphite", bevel=0.004)
    for k, (yy, mat) in enumerate(((-0.06, "OMC_AccentSoft"), (0.0, "OMC_Graphite"), (0.06, "OMC_NavyMetal"))):
        G.cylinder(f"Ladder_Cable_{k}", 0.014, span - 0.06, (0, yy, lz + 0.006), mat, seg=12, rot=(0, 1.5708, 0))

    return {"display": DISPLAY, "platform": plat, "top": round(lz + 0.03, 4), "camera_target_z": 1.05, "ortho_scale": 3.9}
