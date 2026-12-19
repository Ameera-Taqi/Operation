"""VPN — detailed metallic security padlock with illuminated keyhole on a tunnel-ring stand."""

from __future__ import annotations

import math

from lib import modeling as G

DISPLAY = {"en": "VPN", "ar": "الشبكة الافتراضية الخاصة"}


def build() -> dict:
    plat = G.platform(1.4, 1.2)
    base = G.PLATFORM_HEIGHT

    # Stand with encrypted-tunnel rings
    G.box("VPN_Stand", (0.9, 0.6, 0.07), (0, 0, base + 0.035), "OMC_NavyMetal", bevel=0.016, seg=3)
    G.box("VPN_StandTop", (0.8, 0.5, 0.014), (0, 0, base + 0.076), "OMC_MetalBlue", bevel=0.005)
    G.box("VPN_StandGlow", (0.86, 0.56, 0.01), (0, 0, base + 0.008), "OMC_CyanEmit", bevel=0.003)
    # Encrypted-tunnel halo behind the lock
    for k, (r, mat, t) in enumerate(((0.5, "OMC_Steel", 0.01), (0.54, "OMC_CyanEmit", 0.005))):
        G.torus(f"VPN_Tunnel_{k}", r, t, (0, 0.24, base + 0.62), mat, seg_u=96, seg_v=8, plane="XZ")
    for sx in (-1, 1):
        G.box(f"VPN_TunnelMount_{sx}", (0.04, 0.04, 0.16), (sx * 0.3, 0.24, base + 0.14), "OMC_Steel", bevel=0.008)

    z0 = base + 0.083
    BW, BD, BH = 0.74, 0.32, 0.6
    bz = z0 + BH / 2
    G.box("VPN_Body", (BW, BD, BH), (0, 0, bz), "OMC_MetalBlue", bevel=0.075, seg=5)
    # Side grooves
    for k in range(4):
        for sx in (-1, 1):
            G.box(f"VPN_Groove_{sx}_{k}", (0.006, BD - 0.12, 0.012), (sx * (BW / 2 + 0.0005), 0, z0 + 0.14 + k * 0.1), "OMC_Gap", bevel=0)
    # Front inset plate with cyan frame
    fy = -BD / 2
    pw, ph = 0.56, 0.44
    G.box("VPN_FacePlate", (pw, 0.02, ph), (0, fy - 0.002, bz), "OMC_NavyMetal", bevel=0.02, seg=3)
    for name, size, loc in (
        ("T", (pw - 0.04, 0.006, 0.01), (0, fy - 0.013, bz + ph / 2 - 0.03)),
        ("B", (pw - 0.04, 0.006, 0.01), (0, fy - 0.013, bz - ph / 2 + 0.03)),
        ("L", (0.01, 0.006, ph - 0.07), (-pw / 2 + 0.03, fy - 0.013, bz)),
        ("R", (0.01, 0.006, ph - 0.07), (pw / 2 - 0.03, fy - 0.013, bz)),
    ):
        G.box(f"VPN_Frame_{name}", size, loc, "OMC_CyanEmit", bevel=0)
    # Corner screws
    for sx in (-1, 1):
        for sz in (-1, 1):
            G.cylinder(f"VPN_Screw_{sx}{sz}", 0.016, 0.01, (sx * (pw / 2 - 0.055), fy - 0.014, bz + sz * (ph / 2 - 0.055)), "OMC_Steel", seg=16, bevel=0.003, rot=(math.pi / 2, 0, 0))
    # Keyhole: steel escutcheon, dark hole, glowing interior
    kz = bz + 0.03
    G.cylinder("VPN_Escutcheon", 0.085, 0.02, (0, fy - 0.016, kz - 0.02), "OMC_Steel", seg=48, bevel=0.006, rot=(math.pi / 2, 0, 0))
    G.cylinder("VPN_KeyholeTop", 0.034, 0.02, (0, fy - 0.022, kz), "OMC_Gap", seg=32, rot=(math.pi / 2, 0, 0))
    G.prism_xz("VPN_KeyholeSlot", [(-0.018, -0.0), (0.018, 0.0), (0.03, -0.085), (-0.03, -0.085)], 0.02, (0, fy - 0.022, kz), "OMC_Gap", bevel=0.002, seg=1)
    G.cylinder("VPN_KeyGlow", 0.02, 0.012, (0, fy - 0.03, kz), "OMC_CyanEmit", seg=24, rot=(math.pi / 2, 0, 0))
    G.prism_xz("VPN_KeyGlowSlot", [(-0.009, 0.0), (0.009, 0.0), (0.016, -0.07), (-0.016, -0.07)], 0.012, (0, fy - 0.03, kz), "OMC_CyanEmit", bevel=0)
    # Status LEDs under the plate
    for k, mat in enumerate(("OMC_LED_Green", "OMC_LED_Cyan", "OMC_LED_Cyan")):
        G.box(f"VPN_LED_{k}", (0.03, 0.006, 0.01), (-0.05 + k * 0.05, fy - 0.004, z0 + 0.035), mat, bevel=0)

    # Shackle: half torus + legs + collars
    R, r = 0.22, 0.042
    top_body = z0 + BH
    leg = 0.2
    G.torus("VPN_Shackle", R, r, (0, 0, top_body + leg), "OMC_Steel", seg_u=48, seg_v=20, plane="XZ", arc=math.pi)
    for sx in (-1, 1):
        G.cylinder(f"VPN_ShackleLeg_{sx}", r, leg, (sx * R, 0, top_body + leg / 2), "OMC_Steel", seg=32)
        G.cylinder(f"VPN_Collar_{sx}", r + 0.022, 0.035, (sx * R, 0, top_body + 0.012), "OMC_NavyMetal", seg=32, bevel=0.008)
        G.torus(f"VPN_CollarGlow_{sx}", r + 0.022, 0.004, (sx * R, 0, top_body + 0.03), "OMC_CyanEmit", seg_u=32, seg_v=6)
    top = top_body + leg + R + r
    return {"display": DISPLAY, "platform": plat, "top": round(top, 4), "camera_target_z": 0.7}
