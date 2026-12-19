"""Corporate Network — network switch rack, access point and enterprise workstations with floor cable runs."""

from __future__ import annotations

import math
import random

from lib import modeling as G

DISPLAY = {"en": "Corporate Network", "ar": "الشبكة المؤسسية"}


def _switch(i: int, z: float, parent, rnd) -> None:
    w, d, h = 0.62, 0.34, 0.07
    G.box(f"SW{i}_Body", (w, d, h), (0, 0, z), "OMC_NavyMetal", bevel=0.008, parent=parent)
    fy = -d / 2 - 0.002
    G.box(f"SW{i}_Face", (w - 0.02, 0.006, h - 0.014), (0, fy, z), "OMC_Graphite", bevel=0.003, parent=parent)
    for row in range(2):
        for k in range(12):
            x = -0.25 + k * 0.034 + (0.02 if k >= 6 else 0)
            G.box(f"SW{i}_Port_{row}_{k}", (0.024, 0.008, 0.016), (x, fy - 0.004, z + 0.011 - row * 0.022), "OMC_Gap", bevel=0.0015, seg=1, parent=parent)
            if row == 0:
                G.box(f"SW{i}_LED_{k}", (0.008, 0.004, 0.005), (x, fy - 0.006, z + 0.03), rnd.choice(["OMC_LED_Green", "OMC_LED_Green", "OMC_LED_Cyan", "OMC_LED_Amber"] if k == 9 else ["OMC_LED_Green", "OMC_LED_Cyan"]), bevel=0, parent=parent)
    # Uplink modules + accent
    for k in range(2):
        G.box(f"SW{i}_Uplink_{k}", (0.03, 0.008, 0.03), (0.21 + k * 0.04, fy - 0.004, z), "OMC_Steel", bevel=0.003, parent=parent)
    G.box(f"SW{i}_Accent", (0.006, 0.004, h - 0.02), (-w / 2 + 0.02, fy - 0.006, z), "OMC_CyanEmit", bevel=0, parent=parent)


def _rack(base: float, rnd) -> float:
    g = G.group("NetRack", loc=(0, 0.28, base))
    H = 0.86
    G.box("NetRack_Base", (0.76, 0.5, 0.05), (0, 0, 0.025), "OMC_Graphite", bevel=0.01, parent=g)
    for sx in (-1, 1):
        for sy in (-1, 1):
            G.box(f"NetRack_Post_{sx}{sy}", (0.035, 0.035, H), (sx * 0.35, sy * 0.2, 0.05 + H / 2), "OMC_MetalBlue", bevel=0.008, parent=g)
        G.box(f"NetRack_PostGlow_{sx}", (0.006, 0.006, H - 0.12), (sx * 0.35, -0.22, 0.05 + H / 2), "OMC_CyanEmit", bevel=0, parent=g)
    G.box("NetRack_Top", (0.76, 0.5, 0.04), (0, 0, 0.05 + H + 0.02), "OMC_NavyMetal", bevel=0.01, seg=3, parent=g)
    for i in range(4):
        _switch(i, 0.2 + i * 0.16, g, rnd)
    # Patch cables arcing from switches down into the floor tray
    for i in range(4):
        z = 0.2 + i * 0.16
        G.torus(f"NetRack_Cable_{i}", 0.05, 0.006, (-0.3, -0.2, z - 0.05), "OMC_BlueEmit", seg_u=16, seg_v=6, plane="XZ", arc=math.pi, rot=(0, math.pi / 2, 0), parent=g)
    # Access point on top
    G.cylinder("NetAP_Body", 0.1, 0.03, (0.0, 0.0, 0.05 + H + 0.055), "OMC_Steel", seg=40, bevel=0.01, parent=g)
    G.torus("NetAP_Ring", 0.07, 0.005, (0.0, 0.0, 0.05 + H + 0.071), "OMC_CyanEmit", seg_u=40, seg_v=6, parent=g)
    for k, a in enumerate((-0.5, 0.5)):
        G.box(f"NetAP_Antenna_{k}", (0.012, 0.012, 0.16), (0.07 * math.sin(a) * 2, -0.04, 0.05 + H + 0.14), "OMC_Graphite", bevel=0.004, rot=(0, a * 0.4, 0), parent=g)
    return base + 0.05 + H + 0.2


def _workstation(i: int, x: float, y: float, yaw: float, base: float, seed: int) -> None:
    g = G.group(f"WS{i}", loc=(x, y, base), rot=(0, 0, yaw))
    G.box(f"WS{i}_Top", (0.5, 0.3, 0.025), (0, 0, 0.36), "OMC_Graphite", bevel=0.006, parent=g)
    G.box(f"WS{i}_TopEdge", (0.5, 0.006, 0.008), (0, -0.152, 0.36), "OMC_CyanEmit", bevel=0, parent=g)
    for sx in (-1, 1):
        G.box(f"WS{i}_Leg_{sx}", (0.025, 0.26, 0.35), (sx * 0.22, 0, 0.175), "OMC_NavyMetal", bevel=0.006, parent=g)
    G.box(f"WS{i}_Modesty", (0.42, 0.015, 0.16), (0, 0.11, 0.25), "OMC_NavyMetal", bevel=0.004, parent=g)
    # Monitor
    G.box(f"WS{i}_MonBase", (0.12, 0.08, 0.01), (0, 0.06, 0.378), "OMC_Steel", bevel=0.004, parent=g)
    G.box(f"WS{i}_MonNeck", (0.02, 0.02, 0.1), (0, 0.07, 0.43), "OMC_Steel", bevel=0.005, parent=g)
    G.box(f"WS{i}_MonFrame", (0.36, 0.022, 0.22), (0, 0.05, 0.57), "OMC_NavyMetal", bevel=0.008, parent=g)
    G.box(f"WS{i}_MonScreen", (0.34, 0.006, 0.2), (0, 0.037, 0.57), "OMC_Screen", bevel=0.002, parent=g)
    G.screen_ui(f"WS{i}_UI", 0.32, 0.18, (0, 0.034, 0.57), parent=g, seed=seed)
    # Keyboard + mouse
    G.box(f"WS{i}_Keyboard", (0.24, 0.08, 0.012), (-0.02, -0.06, 0.379), "OMC_Black", bevel=0.004, parent=g)
    for r in range(3):
        G.box(f"WS{i}_KeyRow_{r}", (0.21, 0.016, 0.004), (-0.02, -0.085 + r * 0.024, 0.387), "OMC_Graphite", bevel=0.001, seg=1, parent=g)
    G.box(f"WS{i}_Mouse", (0.03, 0.05, 0.014), (0.15, -0.06, 0.38), "OMC_Black", bevel=0.006, seg=3, parent=g)
    # Tower PC
    G.box(f"WS{i}_PC", (0.09, 0.22, 0.24), (0.15, 0.0, 0.12), "OMC_NavyMetal", bevel=0.008, parent=g)
    G.box(f"WS{i}_PCGlow", (0.004, 0.006, 0.18), (0.15 - 0.046, -0.1, 0.12), "OMC_CyanEmit", bevel=0, parent=g)


def build() -> dict:
    plat = G.platform(2.0, 1.6)
    base = G.PLATFORM_HEIGHT
    rnd = random.Random(5)
    top = _rack(base, rnd)
    _workstation(0, -0.6, -0.34, math.radians(-12), base, 11)
    _workstation(1, 0.62, -0.34, math.radians(12), base, 12)
    _workstation(2, -0.72, 0.36, math.radians(-90 + 20), base, 13)

    # Floor cable trays (recessed channel + emissive line) from rack to each desk
    z = base + 0.004
    runs = [
        ((0.0, 0.03), (0.0, -0.2)),
        ((0.0, -0.2), (-0.6, -0.2)),
        ((0.0, -0.2), (0.62, -0.2)),
        ((-0.38, 0.28), (-0.62, 0.28)),
    ]
    for i, (a, b) in enumerate(runs):
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = math.hypot(dx, dy)
        ang = math.atan2(dy, dx)
        G.box(f"Tray_{i}", (length + 0.04, 0.05, 0.008), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z), "OMC_Graphite", bevel=0.002, rot=(0, 0, ang))
        G.box(f"TrayLine_{i}", (length + 0.03, 0.01, 0.006), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z + 0.004), "OMC_CyanEmit", bevel=0, rot=(0, 0, ang))
    return {"display": DISPLAY, "platform": plat, "top": round(top, 4), "camera_target_z": 0.55}
