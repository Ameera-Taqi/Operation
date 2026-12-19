"""
Shared PBR material library (Principled BSDF → glTF metallic/roughness).

Emission strengths are deliberately moderate so the same GLB reads correctly
in Cycles previews and in a realtime Three.js renderer without clipping to white.
"""

from __future__ import annotations

import bpy


def srgb_to_linear(hex_color: str) -> tuple[float, float, float, float]:
    h = hex_color.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i : i + 2], 16) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)


# Design-system palette
PALETTE = {
    "dark_navy": "#071525",
    "metal_blue": "#173B59",
    "cyan": "#27C5FF",
    "electric_blue": "#087FD8",
    "healthy": "#35DB65",
    "warning": "#FFAD32",
    "critical": "#FF414D",
}

# name: (base hex, metallic, roughness, emission hex | None, emission strength, extra)
SPECS: dict[str, dict] = {
    # —— Structural metals ——
    "OMC_NavyMetal": dict(base="#0E2236", metallic=0.78, roughness=0.34, coat=0.25),
    "OMC_MetalBlue": dict(base="#1D4466", metallic=0.82, roughness=0.30, coat=0.2),
    "OMC_Steel": dict(base="#9AA9B8", metallic=1.0, roughness=0.24),
    "OMC_Graphite": dict(base="#161F2B", metallic=0.55, roughness=0.42),
    "OMC_Brick": dict(base="#1E2733", metallic=0.35, roughness=0.55),
    "OMC_Gap": dict(base="#03070C", metallic=0.0, roughness=0.8),
    "OMC_Black": dict(base="#06090E", metallic=0.1, roughness=0.6),
    # —— Platform ——
    "OMC_PlatformBody": dict(base="#081727", metallic=0.72, roughness=0.40),
    "OMC_PlatformTop": dict(base="#0C1D30", metallic=0.70, roughness=0.36, coat=0.3),
    "OMC_PlatformEdge": dict(base="#04101C", metallic=0.2, roughness=0.3, emission="#27C5FF", strength=3.0),
    # For wide edge bands (approved Data Center platform) — same hue, lower radiance
    "OMC_PlatformEdgeSoft": dict(base="#04101C", metallic=0.2, roughness=0.5, emission="#27C5FF", strength=0.12),
    # Dense repeated accents (dozens per asset): same hue at lower radiance
    "OMC_AccentSoft": dict(base="#04101C", metallic=0.2, roughness=0.35, emission="#1E9FE0", strength=0.9),
    # —— Glass / screens ——
    "OMC_Glass": dict(base="#07121F", metallic=0.0, roughness=0.06, coat=0.6),
    "OMC_Window": dict(base="#0B2A44", metallic=0.25, roughness=0.08, emission="#155E92", strength=0.45),
    "OMC_WindowLit": dict(base="#0B2A44", metallic=0.0, roughness=0.1, emission="#2FB4F0", strength=0.95),
    "OMC_Screen": dict(base="#020A14", metallic=0.0, roughness=0.12, emission="#0A3D66", strength=1.0),
    "OMC_ScreenUI": dict(base="#020A14", metallic=0.0, roughness=0.2, emission="#27C5FF", strength=2.4),
    "OMC_ScreenUI2": dict(base="#020A14", metallic=0.0, roughness=0.2, emission="#087FD8", strength=2.4),
    "OMC_CloudGlass": dict(base="#2E8FDB", metallic=0.0, roughness=0.12, emission="#0E6FC0", strength=0.3, alpha=0.5, coat=0.5),
    "OMC_CloudCore": dict(base="#0A2A44", metallic=0.0, roughness=0.3, emission="#27C5FF", strength=1.2),
    # —— Emissive accents ——
    "OMC_CyanEmit": dict(base="#04101C", metallic=0.2, roughness=0.3, emission="#27C5FF", strength=3.2),
    "OMC_BlueEmit": dict(base="#04101C", metallic=0.2, roughness=0.3, emission="#087FD8", strength=3.2),
    "OMC_RedEmit": dict(base="#1A0406", metallic=0.2, roughness=0.3, emission="#FF414D", strength=2.6),
    "OMC_MortarRed": dict(base="#0A0508", metallic=0.0, roughness=0.7, emission="#FF2A3A", strength=0.4),
    "OMC_LED_Green": dict(base="#031006", metallic=0.0, roughness=0.25, emission="#35DB65", strength=4.0),
    "OMC_LED_Amber": dict(base="#120A02", metallic=0.0, roughness=0.25, emission="#FFAD32", strength=4.0),
    "OMC_LED_Red": dict(base="#14040A", metallic=0.0, roughness=0.25, emission="#FF414D", strength=4.0),
    "OMC_LED_Cyan": dict(base="#031018", metallic=0.0, roughness=0.25, emission="#27C5FF", strength=4.0),
    # —— Studio only (never exported) ——
    "STUDIO_Floor": dict(base="#040B14", metallic=0.1, roughness=0.62),
}

# Suggested realtime (Three.js emissiveIntensity) values, recorded in asset metadata.
REALTIME_EMISSIVE_SCALE = 0.32
REALTIME_EMISSIVE_MAX = 1.4


def realtime_emissive(strength: float) -> float:
    return round(min(strength * REALTIME_EMISSIVE_SCALE, REALTIME_EMISSIVE_MAX), 3)


def _set_input(bsdf, names, value):
    for n in names:
        if n in bsdf.inputs:
            bsdf.inputs[n].default_value = value
            return


def get(name: str) -> bpy.types.Material:
    """Return the shared material, creating it on first use."""
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    spec = SPECS[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    out.location = (300, 0)

    _set_input(bsdf, ["Base Color"], srgb_to_linear(spec["base"]))
    _set_input(bsdf, ["Metallic"], spec["metallic"])
    _set_input(bsdf, ["Roughness"], spec["roughness"])
    if spec.get("coat"):
        _set_input(bsdf, ["Coat Weight", "Clearcoat"], spec["coat"])
        _set_input(bsdf, ["Coat Roughness", "Clearcoat Roughness"], 0.18)
    if spec.get("emission"):
        _set_input(bsdf, ["Emission Color", "Emission"], srgb_to_linear(spec["emission"]))
        _set_input(bsdf, ["Emission Strength"], spec["strength"])
    alpha = spec.get("alpha")
    if alpha is not None:
        _set_input(bsdf, ["Alpha"], alpha)
        for attr, val in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(mat, attr, val)
            except (AttributeError, TypeError):
                pass
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    mat.diffuse_color = srgb_to_linear(spec["emission"] if spec.get("emission") else spec["base"])
    return mat


def describe(name: str) -> dict:
    spec = SPECS.get(name, {})
    d = {
        "name": name,
        "baseColor": spec.get("base"),
        "metallic": spec.get("metallic"),
        "roughness": spec.get("roughness"),
    }
    if spec.get("emission"):
        d["emissive"] = spec["emission"]
        d["emissiveStrengthBlender"] = spec["strength"]
        d["emissiveIntensityRealtime"] = realtime_emissive(spec["strength"])
    if spec.get("alpha") is not None:
        d["alpha"] = spec["alpha"]
    return d
