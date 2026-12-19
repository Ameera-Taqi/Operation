"""Firewall — detailed brick wall on a security appliance, with controlled red illumination."""

from __future__ import annotations

import random

from lib import modeling as G

DISPLAY = {"en": "Firewall", "ar": "الجدار الناري"}


def _appliance(base: float) -> float:
    w, d, h = 1.62, 0.72, 0.24
    zc = base + h / 2
    G.box("FW_Appliance", (w, d, h), (0, 0, zc), "OMC_NavyMetal", bevel=0.014, seg=3)
    G.box("FW_ApplianceTop", (w - 0.06, d - 0.06, 0.012), (0, 0, base + h + 0.004), "OMC_MetalBlue", bevel=0.004)
    fy = -d / 2 - 0.002
    # Front: port bank, LEDs, cyan accent strips (no text)
    G.box("FW_PortBay", (0.82, 0.01, 0.12), (-0.24, fy, zc), "OMC_Graphite", bevel=0.004)
    for row in range(2):
        for i in range(12):
            G.box(f"FW_Port_{row}_{i}", (0.045, 0.012, 0.036), (-0.6 + i * 0.065, fy - 0.004, zc + 0.025 - row * 0.05), "OMC_Gap", bevel=0.002, seg=1)
    rnd = random.Random(7)
    for i in range(12):
        G.box(f"FW_PortLED_{i}", (0.012, 0.006, 0.008), (-0.6 + i * 0.065, fy - 0.006, zc + 0.058), rnd.choice(["OMC_LED_Green", "OMC_LED_Green", "OMC_LED_Cyan"]), bevel=0)
    G.box("FW_StatusPanel", (0.3, 0.01, 0.1), (0.5, fy, zc), "OMC_Screen", bevel=0.004)
    G.box("FW_StatusBar1", (0.2, 0.004, 0.012), (0.48, fy - 0.007, zc + 0.02), "OMC_ScreenUI", bevel=0)
    G.box("FW_StatusBar2", (0.14, 0.004, 0.012), (0.45, fy - 0.007, zc - 0.01), "OMC_ScreenUI2", bevel=0)
    G.box("FW_StatusAlert", (0.016, 0.004, 0.016), (0.62, fy - 0.007, zc + 0.02), "OMC_LED_Red", bevel=0)
    for sz in (-1, 1):
        G.box(f"FW_FrontStrip_{sz}", (w - 0.12, 0.006, 0.008), (0, fy - 0.002, zc + sz * 0.1), "OMC_CyanEmit", bevel=0)
    for sx in (-1, 1):
        G.box(f"FW_SideStrip_{sx}", (0.006, d - 0.12, 0.008), (sx * (w / 2 + 0.002), 0, zc + 0.06), "OMC_CyanEmit", bevel=0)
        G.box(f"FW_SideVent_{sx}", (0.006, 0.3, 0.06), (sx * (w / 2 + 0.002), 0.1, zc - 0.04), "OMC_Gap", bevel=0.002)
    return base + h + 0.01


def _wall(z0: float) -> float:
    rnd = random.Random(42)
    ww, wd = 1.42, 0.14
    rows = 8
    bh, gap = 0.105, 0.016
    bw = 0.2
    wall_h = rows * (bh + gap) + gap
    # Mortar core (faint red glow in the joints)
    G.box("FW_Mortar", (ww - 0.02, wd, wall_h), (0, 0.02, z0 + wall_h / 2), "OMC_MortarRed", bevel=0.004)
    depth = 0.2
    for r in range(rows):
        z = z0 + gap + r * (bh + gap) + bh / 2
        offset = 0.0 if r % 2 == 0 else (bw + gap) / 2
        x = -ww / 2 + gap / 2 - offset
        i = 0
        while x < ww / 2 - 0.01:
            x0 = max(x, -ww / 2 + gap / 2)
            x1 = min(x + bw, ww / 2 - gap / 2)
            if x1 - x0 > 0.04:
                push = rnd.uniform(-0.012, 0.014)
                G.box(
                    f"FW_Brick_{r}_{i}",
                    (x1 - x0, depth, bh),
                    ((x0 + x1) / 2, 0.02 + push, z),
                    "OMC_Brick",
                    bevel=0.012,
                    seg=2,
                )
            x += bw + gap
            i += 1
    # Coping + side posts
    G.box("FW_Coping", (ww + 0.08, depth + 0.06, 0.05), (0, 0.02, z0 + wall_h + 0.025), "OMC_MetalBlue", bevel=0.012, seg=3)
    G.box("FW_CopingLine", (ww, 0.008, 0.008), (0, 0.02 - depth / 2 - 0.032, z0 + wall_h + 0.025), "OMC_RedEmit", bevel=0)
    for sx in (-1, 1):
        x = sx * (ww / 2 + 0.035)
        G.box(f"FW_Post_{sx}", (0.07, depth + 0.04, wall_h + 0.02), (x, 0.02, z0 + wall_h / 2), "OMC_NavyMetal", bevel=0.012, seg=3)
        G.box(f"FW_PostLine_{sx}", (0.01, 0.006, wall_h - 0.12), (x, 0.02 - depth / 2 - 0.023, z0 + wall_h / 2), "OMC_CyanEmit", bevel=0)
        G.box(f"FW_PostCap_{sx}", (0.09, depth + 0.07, 0.03), (x, 0.02, z0 + wall_h + 0.065), "OMC_Steel", bevel=0.008)
    # Controlled red illumination: base light bar under the wall face
    G.box("FW_BaseGlow", (ww - 0.04, 0.01, 0.012), (0, 0.02 - depth / 2 - 0.018, z0 + 0.008), "OMC_RedEmit", bevel=0)
    return z0 + wall_h + 0.08


def build() -> dict:
    plat = G.platform(1.86, 1.06)
    z = _appliance(G.PLATFORM_HEIGHT)
    top = _wall(z)
    return {"display": DISPLAY, "platform": plat, "top": round(top, 4), "camera_target_z": 0.78}
