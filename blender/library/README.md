# OMC 3D Infrastructure Asset Library — v01 (Phase 01, pending approval)

Eleven procedurally built Blender assets that share one design system. Every asset has a
build script, a `.blend` file, a web-ready `.glb`, a studio preview `.png` and a metadata `.json`.
Nothing in this folder is wired into the dashboard yet.

| Asset | id | Platform (m) |
|---|---|---|
| Data Center | `data_center` | 2.62 × 1.62 |
| Core Systems | `core_systems` | 1.86 × 1.26 |
| Databases | `databases` | 1.40 × 1.40 |
| Firewall | `firewall` | 1.86 × 1.06 |
| Internet | `internet` | 1.50 × 1.50 |
| IDS/IPS | `ids_ips` | 1.50 × 1.20 |
| VPN | `vpn` | 1.40 × 1.20 |
| Corporate Network | `corporate_network` | 2.00 × 1.60 |
| Applications | `applications` | 1.60 × 1.60 |
| User Services | `user_services` | 2.00 × 1.40 |
| Branches | `branches` | 2.00 × 1.60 |

## Layout

```
library/
  build.py            build / render / export / validate (all or selected assets)
  composition.py      full-infrastructure preview from the exported GLBs
  run_library.sh      runs build, composition and contact sheet in one go
  lib/materials.py    shared PBR material library (OMC_*)
  lib/modeling.py     modeling utilities (beveled boxes, lathe, prisms, platform, anchors, screen UI)
  lib/studio.py       the single preview studio (lights, camera, world, floor). Never exported.
  lib/export.py       merge-by-material, GLB export, reimport validation, metadata
  assets/<id>.py      one build script per asset
  blend/ glb/ renders/ metadata/   generated outputs (<id>_v01.*)
  showcase/           contact sheet and composition preview
```

## Running

```bash
./run_library.sh                       # everything (~10 min on an M3; the first run also compiles Metal kernels)
Blender --background --python build.py -- vpn firewall      # selected assets
Blender --background --python build.py -- all --no-render   # export and validate only
```

## Conventions (all assets)

- Units are meters. Blender is Z-up and the front faces −Y. In glTF that is Y-up with the front facing +Z.
- The origin sits at the platform center, ground level (min Z = 0), and is horizontally centered.
- Every platform is 0.125 m tall: body slab, recessed cyan side band, dark top plate, and an inset cyan perimeter line.
- Anchor empties `ANCHOR_front/back/left/right/center` sit at the platform rim, top height. `ANCHOR_top` sits above the asset.
  Positions in both Blender and glTF space are recorded in the metadata.
- Meshes are merged per material into `<id>_<material>` objects, so one draw call per material (10–18 per asset).
- GLBs contain no floor, camera or light. The preview studio lives in the `STUDIO` collection and is excluded from export.
- No text is baked into geometry. Screens use abstract UI blocks only.
- Emissive materials are separate (`OMC_*Emit`, `OMC_LED_*`, `OMC_PlatformEdge`, `OMC_Screen*`). The metadata lists a
  suggested realtime emissive intensity for each one.

## Shared materials

Base metals are `OMC_NavyMetal`, `OMC_MetalBlue`, `OMC_Steel`, `OMC_Graphite` and `OMC_Black`. The platform uses `OMC_PlatformBody`, `OMC_PlatformTop` and
`OMC_PlatformEdge`. Accents are `OMC_CyanEmit`, `OMC_BlueEmit` and `OMC_AccentSoft`. Status LEDs are `OMC_LED_Green/Amber/Red/Cyan`. Special materials are
`OMC_RedEmit` and `OMC_MortarRed` (Firewall only), `OMC_CloudGlass` and `OMC_CloudCore` (Internet), and `OMC_Window(Lit)`
(Branches). Palette: #071525, #173B59, #27C5FF, #087FD8, #35DB65, #FFAD32, #FF414D.

## Validation

After export, each GLB is reimported into an empty scene and checked for: meshes present, ground-aligned,
centered on X and Y, front facing −Y, all anchors present, no studio objects, and no cameras or lights. The results
and triangle and draw-call counts are written to `metadata/<id>_v01.json`.

## Data Center source

`assets/data_center.py` imports the approved `blender/exports/data_center_v01.glb` read-only and rotates it
180° so its populated fronts face the library's forward axis. It then remaps its materials onto the shared library and adds the
library-standard cyan perimeter line. The approved source `.blend`, `.glb` and script are not modified.

## Known limitations

- Preview renders use Cycles with denoising. The realtime (Three.js) look will differ, especially glass and emissive
  falloff, and needs tuning during integration.
- `OMC_CloudGlass` uses alpha blending. In Three.js it needs `transparent: true` and `depthWrite: false` to avoid sorting artifacts.
- The Data Center keeps its approved geometry, which is taller and denser (28.6k triangles) than the other assets. Its preview
  is framed at 0.91× so it fits the shared tile size.
- The composition preview positions come from the dashboard mock layout. The links are illustrative curves between the
  nearest rim anchors, not the dashboard's runtime connection renderer.
