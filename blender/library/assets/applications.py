"""Applications — 2×2 enterprise application server cluster with floating interface panels."""

from __future__ import annotations

import math
import random

from lib import modeling as G

DISPLAY = {"en": "Applications", "ar": "التطبيقات"}

T = 0.48  # tower footprint
TH = 1.32  # tower height
GAP = 0.035


def _tower_face(prefix, cx, cy, z0, axis, sign, rnd, parent=None):
    """Vent slots + light slit on an outward face. axis 'x' → face normal ±X, 'y' → ±Y."""
    off = T / 2 + 0.002
    for col in (-1, 1):
        for row in range(11):
            z = z0 + 0.18 + row * 0.09
            lx = col * 0.11
            if axis == "y":
                loc = (cx + lx, cy + sign * off, z)
                size = (0.13, 0.006, 0.022)
            else:
                loc = (cx + sign * off, cy + lx, z)
                size = (0.006, 0.13, 0.022)
            G.box(f"{prefix}_Vent_{col}_{row}", size, loc, "OMC_Gap", bevel=0.002, seg=1, parent=parent)
    slit = (0.012, 0.006, TH - 0.36) if axis == "y" else (0.006, 0.012, TH - 0.36)
    sloc = (cx, cy + sign * (off + 0.001), z0 + TH / 2 + 0.03) if axis == "y" else (cx + sign * (off + 0.001), cy, z0 + TH / 2 + 0.03)
    G.box(f"{prefix}_Slit", slit, sloc, "OMC_BlueEmit", bevel=0, parent=parent)
    for k in range(4):
        mat = rnd.choice(["OMC_LED_Green", "OMC_LED_Cyan", "OMC_LED_Green"])
        if axis == "y":
            loc = (cx - 0.15 + k * 0.03, cy + sign * (off + 0.002), z0 + 0.1)
            size = (0.014, 0.005, 0.01)
        else:
            loc = (cx + sign * (off + 0.002), cy - 0.15 + k * 0.03, z0 + 0.1)
            size = (0.005, 0.014, 0.01)
        G.box(f"{prefix}_LED_{k}", size, loc, mat, bevel=0, parent=parent)


def _tower(i, sx, sy, base, rnd, parent):
    cx, cy = sx * (T + GAP) / 2, sy * (T + GAP) / 2
    G.box(f"App{i}_Body", (T, T, TH), (cx, cy, base + TH / 2), "OMC_NavyMetal", bevel=0.016, seg=3, parent=parent)
    # Corner rails (chrome edges catch highlights)
    for ex in (-1, 1):
        for ey in (-1, 1):
            G.box(f"App{i}_Rail_{ex}{ey}", (0.02, 0.02, TH - 0.06), (cx + ex * (T / 2 - 0.004), cy + ey * (T / 2 - 0.004), base + TH / 2), "OMC_MetalBlue", bevel=0.006, parent=parent)
    # Outward faces only
    _tower_face(f"App{i}_FY", cx, cy, base, "y", sy, rnd, parent=parent)
    _tower_face(f"App{i}_FX", cx, cy, base, "x", sx, rnd, parent=parent)
    # Top plate + fan grill
    tz = base + TH
    G.box(f"App{i}_TopPlate", (T - 0.03, T - 0.03, 0.03), (cx, cy, tz + 0.015), "OMC_MetalBlue", bevel=0.01, seg=3, parent=parent)
    G.torus(f"App{i}_FanRing", 0.16, 0.012, (cx, cy, tz + 0.034), "OMC_Steel", seg_u=48, seg_v=10, parent=parent)
    G.cylinder(f"App{i}_FanWell", 0.15, 0.008, (cx, cy, tz + 0.03), "OMC_Gap", seg=48, parent=parent)
    for k in range(6):
        a = k * math.pi / 6
        G.box(f"App{i}_FanBlade_{k}", (0.28, 0.012, 0.006), (cx, cy, tz + 0.036), "OMC_Graphite", bevel=0.002, rot=(0, 0, a), parent=parent)
    G.cylinder(f"App{i}_FanHub", 0.04, 0.016, (cx, cy, tz + 0.04), "OMC_MetalBlue", seg=28, bevel=0.004, parent=parent)
    G.torus(f"App{i}_FanGlow", 0.19, 0.005, (cx, cy, tz + 0.032), "OMC_CyanEmit", seg_u=48, seg_v=6, parent=parent)


def _ui_panel(name, w, h, loc, rot, seed):
    g = G.group(f"{name}_Pivot", loc=loc, rot=rot)
    G.box(f"{name}_Frame", (w + 0.03, 0.022, h + 0.03), (0, 0.004, 0), "OMC_MetalBlue", bevel=0.008, parent=g)
    G.box(f"{name}_Screen", (w, 0.012, h), (0, -0.006, 0), "OMC_Screen", bevel=0.002, parent=g)
    G.screen_ui(f"{name}_UI", w * 0.94, h * 0.9, (0, -0.012, 0), parent=g, seed=seed)
    G.box(f"{name}_EdgeGlow", (w + 0.03, 0.006, 0.006), (0, -0.004, -h / 2 - 0.018), "OMC_CyanEmit", bevel=0, parent=g)
    return g


def build() -> dict:
    plat = G.platform(1.6, 1.6)
    base = G.PLATFORM_HEIGHT
    rnd = random.Random(21)
    pw = 2 * T + GAP + 0.1
    # Shared plinth with under-glow
    G.box("App_Plinth", (pw, pw, 0.06), (0.08, 0.1, base + 0.03), "OMC_Graphite", bevel=0.012, seg=3)
    G.box("App_PlinthGlow", (pw - 0.03, pw - 0.03, 0.012), (0.08, 0.1, base + 0.006), "OMC_BlueEmit", bevel=0.003)
    tb = base + 0.06
    cluster = G.group("App_Cluster", loc=(0.08, 0.1, 0))
    for i, (sx, sy) in enumerate(((-1, -1), (1, -1), (-1, 1), (1, 1))):
        _tower(i, sx, sy, tb, rnd, cluster)

    # Floating interface panels on a slim stand (front-left)
    G.cylinder("UI_StandBase", 0.07, 0.02, (-0.56, -0.5, base + 0.01), "OMC_MetalBlue", seg=32, bevel=0.005)
    G.cylinder("UI_StandPole", 0.012, 0.62, (-0.56, -0.5, base + 0.32), "OMC_Steel", seg=16)
    _ui_panel("UI_PanelA", 0.42, 0.26, (-0.5, -0.56, base + 0.78), (math.radians(-8), 0, math.radians(18)), seed=4)
    _ui_panel("UI_PanelB", 0.26, 0.17, (-0.7, -0.38, base + 0.48), (math.radians(-6), 0, math.radians(34)), seed=9)

    top = tb + TH + 0.05
    return {"display": DISPLAY, "platform": plat, "top": round(top, 4), "camera_target_z": 0.85}
