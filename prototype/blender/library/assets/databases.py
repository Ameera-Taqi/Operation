"""Databases — stacked metallic storage cylinders with illuminated cyan rings."""

from __future__ import annotations

import math

from lib import modeling as G

DISPLAY = {"en": "Databases", "ar": "قواعد البيانات"}


def _segment(i: int, z0: float, h: float, r: float) -> None:
    """One storage drum: chrome lips, navy body, recessed seams, status LED."""
    lip = 0.03
    b = 0.012
    G.lathe(
        f"DB_Drum_{i}",
        [
            (0.0, z0),
            (r - b, z0),
            (r, z0 + b),
            (r, z0 + h - b),
            (r - b, z0 + h),
            (0.0, z0 + h),
        ],
        (0, 0, 0),
        "OMC_MetalBlue",
        seg=72,
    )
    for k, zz in enumerate((z0 + lip / 2 + 0.004, z0 + h - lip / 2 - 0.004)):
        G.torus(f"DB_Lip_{i}_{k}", r + 0.002, 0.012, (0, 0, zz), "OMC_Steel", seg_u=72, seg_v=10)
    # Vertical seams around the drum
    for s in range(10):
        a = math.tau * s / 10 + math.pi / 10
        G.box(
            f"DB_Seam_{i}_{s}",
            (0.012, 0.006, h - 0.09),
            (math.cos(a) * (r + 0.001), math.sin(a) * (r + 0.001), z0 + h / 2),
            "OMC_Gap",
            bevel=0.002,
            rot=(0, 0, a + math.pi / 2),
        )
    # Front status cluster
    G.box(f"DB_Plate_{i}", (0.16, 0.012, 0.07), (0.0, -r - 0.004, z0 + h / 2), "OMC_Graphite", bevel=0.004)
    for j, mat in enumerate(("OMC_LED_Green", "OMC_LED_Cyan", "OMC_LED_Cyan")):
        G.box(f"DB_LED_{i}_{j}", (0.022, 0.008, 0.012), (-0.05 + j * 0.05, -r - 0.011, z0 + h / 2), mat, bevel=0.002, seg=1)


def build() -> dict:
    plat = G.platform(1.4, 1.4)
    base = G.PLATFORM_HEIGHT
    r = 0.4

    # Pedestal with under-glow
    G.lathe(
        "DB_Pedestal",
        [(0.0, base), (0.52, base), (0.54, base + 0.02), (0.5, base + 0.07), (0.0, base + 0.07)],
        (0, 0, 0),
        "OMC_NavyMetal",
    )
    G.torus("DB_PedestalGlow", 0.47, 0.01, (0, 0, base + 0.073), "OMC_CyanEmit", seg_u=72, seg_v=8)

    z = base + 0.08
    h = 0.3
    gap = 0.045
    for i in range(3):
        _segment(i, z, h, r)
        if i < 2:
            # Illuminated ring between drums (recessed core + emissive band)
            G.cylinder(f"DB_RingCore_{i}", r - 0.035, gap, (0, 0, z + h + gap / 2), "OMC_Gap", seg=72)
            G.cylinder(f"DB_Ring_{i}", r - 0.012, gap * 0.45, (0, 0, z + h + gap / 2), "OMC_CyanEmit", seg=72)
        z += h + gap

    top = z - gap
    # Cap: shallow dome, recessed disc, emissive center ring
    G.lathe(
        "DB_Cap",
        [(0.0, top), (r, top), (r - 0.01, top + 0.03), (r - 0.06, top + 0.05), (0.0, top + 0.055)],
        (0, 0, 0),
        "OMC_Steel",
        seg=72,
    )
    G.cylinder("DB_CapInset", r * 0.62, 0.012, (0, 0, top + 0.056), "OMC_NavyMetal", seg=72, bevel=0.004)
    G.torus("DB_CapRing", r * 0.45, 0.008, (0, 0, top + 0.064), "OMC_CyanEmit", seg_u=72, seg_v=8)
    G.cylinder("DB_CapHub", 0.06, 0.02, (0, 0, top + 0.068), "OMC_MetalBlue", seg=40, bevel=0.005)

    return {"display": DISPLAY, "platform": plat, "top": round(top + 0.08, 4), "camera_target_z": 0.7}
