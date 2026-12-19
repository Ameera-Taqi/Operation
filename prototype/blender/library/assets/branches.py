"""Branches — modern corporate campus: curtain-wall tower, secondary tower and glazed annex."""

from __future__ import annotations

import random

from lib import modeling as G

DISPLAY = {"en": "Branches", "ar": "الفروع"}


def _curtain_tower(prefix, cx, cy, w, d, floors, fh, base, rnd, lit_ratio=0.25):
    """Glazed tower: core, per-floor glass bands, slab edges, mullions on all faces."""
    H = floors * fh
    G.box(f"{prefix}_Core", (w - 0.04, d - 0.04, H), (cx, cy, base + H / 2), "OMC_NavyMetal", bevel=0.01)
    for f in range(floors):
        z = base + f * fh
        G.box(f"{prefix}_Slab_{f}", (w + 0.012, d + 0.012, 0.018), (cx, cy, z + 0.009), "OMC_MetalBlue", bevel=0.004, seg=1)
        mat = "OMC_WindowLit" if rnd.random() < lit_ratio else "OMC_Window"
        G.box(f"{prefix}_Glass_{f}", (w - 0.01, d - 0.01, fh - 0.022), (cx, cy, z + 0.018 + (fh - 0.022) / 2), mat, bevel=0.002, seg=1)
    # Mullions
    n_w = max(3, int(w / 0.09))
    n_d = max(3, int(d / 0.09))
    for k in range(1, n_w):
        x = cx - w / 2 + k * w / n_w
        for sy in (-1, 1):
            G.box(f"{prefix}_MullW_{sy}_{k}", (0.008, 0.012, H), (x, cy + sy * (d / 2 + 0.001), base + H / 2), "OMC_Steel", bevel=0, seg=1)
    for k in range(1, n_d):
        y = cy - d / 2 + k * d / n_d
        for sx in (-1, 1):
            G.box(f"{prefix}_MullD_{sx}_{k}", (0.012, 0.008, H), (cx + sx * (w / 2 + 0.001), y, base + H / 2), "OMC_Steel", bevel=0, seg=1)
    # Corner fins
    for sx in (-1, 1):
        for sy in (-1, 1):
            G.box(f"{prefix}_Fin_{sx}{sy}", (0.022, 0.022, H + 0.02), (cx + sx * w / 2, cy + sy * d / 2, base + H / 2 + 0.01), "OMC_MetalBlue", bevel=0.005)
    # Crown
    top = base + H
    G.box(f"{prefix}_Crown", (w + 0.03, d + 0.03, 0.06), (cx, cy, top + 0.03), "OMC_NavyMetal", bevel=0.01, seg=3)
    G.box(f"{prefix}_CrownLine", (w + 0.034, d + 0.034, 0.008), (cx, cy, top + 0.045), "OMC_CyanEmit", bevel=0)
    return top + 0.06


def _rooftop(prefix, cx, cy, z, w, d, rnd):
    G.box(f"{prefix}_HVAC_A", (w * 0.32, d * 0.36, 0.07), (cx - w * 0.18, cy + d * 0.12, z + 0.035), "OMC_Graphite", bevel=0.008)
    G.cylinder(f"{prefix}_HVAC_Fan", w * 0.1, 0.012, (cx - w * 0.18, cy + d * 0.12, z + 0.074), "OMC_Steel", seg=24)
    G.box(f"{prefix}_HVAC_B", (w * 0.22, d * 0.26, 0.05), (cx + w * 0.2, cy - d * 0.14, z + 0.025), "OMC_Graphite", bevel=0.006)
    G.box(f"{prefix}_Parapet", (w * 0.12, d * 0.5, 0.09), (cx + w * 0.3, cy + d * 0.18, z + 0.045), "OMC_MetalBlue", bevel=0.006)


def build() -> dict:
    plat = G.platform(2.0, 1.6)
    base = G.PLATFORM_HEIGHT
    rnd = random.Random(77)

    # Plaza paving with inset light strips
    G.box("Plaza", (1.86, 1.46, 0.012), (0, 0, base + 0.006), "OMC_Graphite", bevel=0.004)
    for k, y in enumerate((-0.62, 0.62)):
        G.box(f"PlazaLine_{k}", (1.7, 0.01, 0.004), (0, y, base + 0.014), "OMC_BlueEmit", bevel=0)
    pb = base + 0.012

    # Main tower (back-left)
    t1 = _curtain_tower("TowerA", -0.32, 0.18, 0.62, 0.52, 11, 0.142, pb, rnd)
    _rooftop("TowerA", -0.32, 0.18, t1, 0.62, 0.52, rnd)
    G.cylinder("TowerA_Mast", 0.01, 0.3, (-0.18, 0.28, t1 + 0.15), "OMC_Steel", seg=12)
    G.sphere("TowerA_MastTip", 0.016, (-0.18, 0.28, t1 + 0.31), "OMC_CyanEmit")

    # Secondary tower (back-right)
    t2 = _curtain_tower("TowerB", 0.48, 0.3, 0.42, 0.42, 7, 0.142, pb, rnd, lit_ratio=0.35)
    _rooftop("TowerB", 0.48, 0.3, t2, 0.42, 0.42, rnd)

    # Glazed annex + entrance canopy (front)
    ah = 0.34
    G.box("Annex_Core", (0.98, 0.4, ah), (0.12, -0.42, pb + ah / 2), "OMC_NavyMetal", bevel=0.01)
    G.box("Annex_Glass", (0.96, 0.392, ah - 0.06), (0.12, -0.42, pb + 0.03 + (ah - 0.06) / 2), "OMC_Window", bevel=0.002)
    for k in range(1, 11):
        x = 0.12 - 0.49 + k * 0.098
        G.box(f"Annex_Mull_{k}", (0.008, 0.012, ah - 0.06), (x, -0.42 - 0.197, pb + 0.03 + (ah - 0.06) / 2), "OMC_Steel", bevel=0, seg=1)
    G.box("Annex_Roof", (1.02, 0.44, 0.04), (0.12, -0.42, pb + ah + 0.02), "OMC_MetalBlue", bevel=0.01, seg=3)
    G.box("Annex_RoofLine", (1.024, 0.444, 0.006), (0.12, -0.42, pb + ah + 0.03), "OMC_CyanEmit", bevel=0)
    G.box("Annex_Base", (1.0, 0.42, 0.03), (0.12, -0.42, pb + 0.015), "OMC_MetalBlue", bevel=0.006)
    _rooftop("Annex", 0.12, -0.42, pb + ah + 0.04, 0.98, 0.4, rnd)
    # Entrance canopy
    G.box("Canopy", (0.36, 0.2, 0.02), (-0.1, -0.7, pb + 0.2), "OMC_MetalBlue", bevel=0.006)
    G.box("CanopyLight", (0.32, 0.004, 0.006), (-0.1, -0.8, pb + 0.2), "OMC_CyanEmit", bevel=0)
    for sx in (-1, 1):
        G.cylinder(f"CanopyCol_{sx}", 0.008, 0.2, (-0.1 + sx * 0.15, -0.78, pb + 0.1), "OMC_Steel", seg=12)
    G.box("Entrance", (0.22, 0.01, 0.16), (-0.1, -0.622, pb + 0.09), "OMC_WindowLit", bevel=0.002)
    # Bollard lights along the plaza
    for k in range(6):
        x = -0.85 + k * 0.34
        G.cylinder(f"Bollard_{k}", 0.012, 0.05, (x, -0.72 if k != 2 else -0.6, pb + 0.025), "OMC_Steel", seg=12)
        G.cylinder(f"BollardLight_{k}", 0.013, 0.01, (x, -0.72 if k != 2 else -0.6, pb + 0.052), "OMC_CyanEmit", seg=12)
    return {"display": DISPLAY, "platform": plat, "top": round(t1 + 0.32, 4), "camera_target_z": 0.95}
