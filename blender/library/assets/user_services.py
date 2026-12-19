"""User Services — two professional desktop workstations with dual monitors, peripherals and chairs."""

from __future__ import annotations

import math

from lib import modeling as G

DISPLAY = {"en": "User Services", "ar": "خدمات المستخدمين"}


def _monitor(prefix, x, yaw, z, parent, seed):
    g = G.group(f"{prefix}_Pivot", loc=(x, 0.1, z), rot=(0, 0, yaw), parent=parent)
    G.box(f"{prefix}_Frame", (0.4, 0.024, 0.25), (0, 0, 0.2), "OMC_NavyMetal", bevel=0.009, seg=3, parent=g)
    G.box(f"{prefix}_Screen", (0.38, 0.006, 0.228), (0, -0.013, 0.2), "OMC_Screen", bevel=0.002, parent=g)
    G.screen_ui(f"{prefix}_UI", 0.36, 0.21, (0, -0.016, 0.2), parent=g, seed=seed)
    G.box(f"{prefix}_Back", (0.16, 0.03, 0.12), (0, 0.025, 0.2), "OMC_Graphite", bevel=0.008, parent=g)
    G.box(f"{prefix}_Neck", (0.025, 0.025, 0.12), (0, 0.04, 0.06), "OMC_Steel", bevel=0.006, parent=g)
    G.box(f"{prefix}_Foot", (0.16, 0.11, 0.012), (0, 0.03, 0.006), "OMC_Steel", bevel=0.005, parent=g)


def _chair(prefix, x, y, yaw, base):
    g = G.group(prefix, loc=(x, y, base), rot=(0, 0, yaw))
    for k in range(5):
        a = k * math.tau / 5
        G.box(f"{prefix}_Leg_{k}", (0.2, 0.026, 0.02), (math.cos(a) * 0.1, math.sin(a) * 0.1, 0.03), "OMC_Steel", bevel=0.006, rot=(0, 0, a), parent=g)
        G.sphere(f"{prefix}_Wheel_{k}", 0.018, (math.cos(a) * 0.19, math.sin(a) * 0.19, 0.018), "OMC_Black", seg=12, rings=8, parent=g)
    G.cylinder(f"{prefix}_Gas", 0.018, 0.2, (0, 0, 0.14), "OMC_Steel", seg=16, parent=g)
    G.box(f"{prefix}_Seat", (0.3, 0.28, 0.05), (0, 0, 0.26), "OMC_Graphite", bevel=0.02, seg=3, parent=g)
    G.box(f"{prefix}_Back", (0.28, 0.04, 0.32), (0, 0.15, 0.46), "OMC_Graphite", bevel=0.02, seg=3, rot=(math.radians(-8), 0, 0), parent=g)
    G.box(f"{prefix}_BackAccent", (0.2, 0.006, 0.008), (0, 0.172, 0.6), "OMC_CyanEmit", bevel=0, parent=g)
    for sx in (-1, 1):
        G.box(f"{prefix}_Arm_{sx}", (0.03, 0.18, 0.02), (sx * 0.16, 0.02, 0.36), "OMC_NavyMetal", bevel=0.006, parent=g)
        G.box(f"{prefix}_ArmPost_{sx}", (0.02, 0.02, 0.09), (sx * 0.16, 0.06, 0.31), "OMC_Steel", bevel=0.004, parent=g)


def _pod(i: int, x: float, base: float) -> None:
    g = G.group(f"Pod{i}", loc=(x, 0.12, base))
    # Desk
    G.box(f"Pod{i}_Top", (0.84, 0.46, 0.03), (0, 0, 0.42), "OMC_Graphite", bevel=0.008, seg=3, parent=g)
    G.box(f"Pod{i}_Trim", (0.84, 0.008, 0.012), (0, -0.233, 0.42), "OMC_CyanEmit", bevel=0, parent=g)
    for sx in (-1, 1):
        G.box(f"Pod{i}_Leg_{sx}", (0.03, 0.42, 0.405), (sx * 0.39, 0, 0.2025), "OMC_NavyMetal", bevel=0.008, parent=g)
        G.box(f"Pod{i}_LegFoot_{sx}", (0.05, 0.44, 0.015), (sx * 0.39, 0, 0.0075), "OMC_Steel", bevel=0.004, parent=g)
    G.box(f"Pod{i}_Modesty", (0.74, 0.015, 0.2), (0, 0.19, 0.3), "OMC_NavyMetal", bevel=0.005, parent=g)
    # Dual monitors angled inward
    _monitor(f"Pod{i}_MonL", -0.2, math.radians(-12), 0.435, g, seed=30 + i)
    _monitor(f"Pod{i}_MonR", 0.2, math.radians(12), 0.435, g, seed=40 + i)
    # Peripherals
    G.box(f"Pod{i}_Keyboard", (0.3, 0.1, 0.012), (-0.03, -0.1, 0.441), "OMC_Black", bevel=0.004, parent=g)
    for r in range(4):
        G.box(f"Pod{i}_Keys_{r}", (0.27, 0.014, 0.004), (-0.03, -0.135 + r * 0.022, 0.449), "OMC_Graphite", bevel=0.001, seg=1, parent=g)
    G.box(f"Pod{i}_Mouse", (0.035, 0.06, 0.016), (0.18, -0.1, 0.443), "OMC_Black", bevel=0.007, seg=3, parent=g)
    G.box(f"Pod{i}_Pad", (0.12, 0.12, 0.003), (0.18, -0.1, 0.4365), "OMC_Gap", bevel=0.002, parent=g)
    G.box(f"Pod{i}_Phone", (0.08, 0.1, 0.03), (-0.33, -0.08, 0.45), "OMC_NavyMetal", bevel=0.01, parent=g)
    G.box(f"Pod{i}_PhoneScreen", (0.05, 0.004, 0.025), (-0.33, -0.13, 0.46), "OMC_ScreenUI2", bevel=0, rot=(math.radians(-30), 0, 0), parent=g)
    # Tower PC under desk
    G.box(f"Pod{i}_PC", (0.12, 0.34, 0.34), (0.28, 0.02, 0.17), "OMC_NavyMetal", bevel=0.01, seg=3, parent=g)
    G.box(f"Pod{i}_PCGlow", (0.004, 0.008, 0.26), (0.28 - 0.062, -0.15, 0.17), "OMC_CyanEmit", bevel=0, parent=g)
    G.box(f"Pod{i}_PCPower", (0.004, 0.012, 0.012), (0.28 - 0.062, -0.12, 0.31), "OMC_LED_Green", bevel=0, parent=g)


def build() -> dict:
    plat = G.platform(2.0, 1.4)
    base = G.PLATFORM_HEIGHT
    _pod(0, -0.48, base)
    _pod(1, 0.48, base)
    _chair("Chair0", -0.62, -0.42, math.radians(200), base)
    _chair("Chair1", 0.36, -0.42, math.radians(165), base)
    # Divider screen between pods
    G.box("Divider", (0.02, 0.44, 0.34), (0, 0.12, base + 0.6), "OMC_MetalBlue", bevel=0.006)
    G.box("DividerGlow", (0.024, 0.006, 0.3), (0, -0.1, base + 0.6), "OMC_CyanEmit", bevel=0)
    return {"display": DISPLAY, "platform": plat, "top": round(base + 0.95, 4), "camera_target_z": 0.5}
