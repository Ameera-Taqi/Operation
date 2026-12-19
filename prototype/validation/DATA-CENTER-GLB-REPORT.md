# Data Center GLB — Diagnosis & Fix

## Root cause

1. **Empty file at the served path.** `assets/models/data_center_v01.glb` was a 132-byte glTF stub
   (Blender exporter header, `scenes:[{name:"Scene"}]`, 0 nodes / 0 meshes / 0 materials).
   It returned HTTP 200 and parsed without error, so GLTFLoader reported success with nothing to draw.
   The real export (`blender/exports/data_center_v01.glb`, 2,677,560 B) was never copied into the served path.
2. **No fallback.** `createDataCenter()` returned an empty group when the GLB had 0 meshes, leaving the location blank.
3. **Exposure mismatch (after the file was fixed).** Blender emissive strengths (2.2–27, Cycles-calibrated)
   clipped the platform and rack caps to white under realtime bloom.
4. **Stale labels (exposed by the GLB rebuild).** CSS2D label DOM nodes were not removed when their parent group was removed.

## Fix

- Copied `blender/exports/data_center_v01.glb` → `assets/models/data_center_v01.glb` (SHA-1 identical).
  Empty stub preserved at `validation/backup/data_center_v01.EMPTY_STUB_132B.glb`.
- `scripts/asset-factory.js`: procedural Data Center renders immediately; GLB loads in the background and swaps in
  only when it has > 0 meshes. On 404 / parse error / empty file the procedural version stays.
  GLB meshes merged by material (1083 → 11 draw meshes), emissive intensity scaled ×0.09 (max 2.4), colors untouched.
- `scripts/infrastructure-view.js`: rebuild on GLB settle, explicit label DOM cleanup, `window.__dcStatus` dev diagnostics.
- `model-preview.html`: dev-only isolated viewer with load / HTTP / size / mesh / vertex / bbox / camera diagnostics.

## Verification (Playwright, 1920×1080)

| Check | Result |
|---|---|
| Preview: HTTP / size | 200 / 2,677,560 B |
| Preview: meshes / vertices / materials | 1083 / 56,784 / 11 |
| Preview: bbox (source units) | 2.62 × 2.17 × 1.62 |
| Dashboard: initial source → final source | procedural → glb |
| Dashboard: in scene / in frustum after rotate + zoom + mode switch | yes / yes |
| Label DOM nodes | 11 (= asset count) |
| GLB 404 / empty GLB | procedural Data Center visible, no page errors |
| Console errors / failed requests | none |

Scripts: `node validation/diagnose-glb.mjs`, `node validation/diagnose-glb-fallback.mjs`.

## Rendering & visual fidelity correction

Confirmed issues:

1. **Orientation.** Rack fronts (server sleds, LEDs, vents, handles) are authored at glTF −Z. The dashboard camera
   views from +X/+Z, so it showed the plain back panels. The approved Blender render also shows the backs
   (camera at Blender −Y, azimuth 18°, elevation 22°).
2. **White platform.** `Platform_Glow` is a filled 2.35 × 1.35 slab sharing `DC_CyanEmissive` (strength 18) with the rack caps.
3. **Washed-out metal.** Smooth metal (roughness 0.22–0.32) reflected the RoomEnvironment at full strength.
4. **Bloom.** Full-frame threshold bloom; any bright metal highlight glowed.
5. **Double-added emissives (found while fixing bloom).** The selective-bloom mix initially sampled the composer buffer,
   which also contains the unblurred emissive render.
6. **Connections.** All Data Center links ended at the model's center and passed through the racks.

Corrections (GLB file and its PBR values untouched; only intensities set at load time):

- Model yaw = 180° + 27° → fronts face the camera at the render's 18° three-quarter offset.
- `Platform_Glow` gets its own material instance (clone of the original) so it can be dimmed independently.
- Emissive intensity per material: Platform 0.02, PlatformGlowSurface 0.02, PlatformEdge 1.4, CyanEmissive 0.3,
  LED green/amber 1.0, LED blue 0.7. `envMapIntensity` 0.1 on Data Center materials only.
- Selective bloom: only emissive meshes, links and pulses feed the bloom buffer; everything else renders black there.
  Composite uses the blur-only buffer + `OutputPass` (ACES, sRGB). Bloom 0.45 / radius 0.4 / threshold 0.55.
- Scene lights, exposure (1.05) and tone mapping unchanged globally.
- Data Center links anchor on the platform rim (rotated rectangle intersection toward each peer) at platform height.
- Scale unchanged (largest axis 3.6, aspect preserved), platform base at y = 0.

Screenshots: `screenshots/dashboard_datacenter_closeup.png`, `screenshots/dashboard_datacenter_glb.png`,
`screenshots/dashboard_datacenter_glb_rotated.png`. Tuning A/B: `node validation/tune-dc.mjs '<variants json>'`.
