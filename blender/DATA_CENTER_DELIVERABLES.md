# Data Center Asset — Deliverables (Pending Approval)

Generated via Blender CLI automation (`bpy`). Dashboard / Three.js / Live Network Topology were **not** modified. Existing `prototype/assets/models/data_center_v01.glb` (132 B empty stub) was **not** overwritten.

## Preview render

![Data Center v01](renders/data_center_v01.png)

## Deliverable paths

| Deliverable | Absolute path |
|-------------|---------------|
| Editable Blender project | `/Users/ameerataqi/Desktop/Operation/prototype/blender/assets/data_center/data_center_v01.blend` (~470 KB) |
| Generation script | `/Users/ameerataqi/Desktop/Operation/prototype/blender/scripts/generate_data_center.py` |
| Pipeline helpers | `/Users/ameerataqi/Desktop/Operation/prototype/blender/pipeline/common.py` |
| CLI runner | `/Users/ameerataqi/Desktop/Operation/prototype/blender/scripts/run_data_center.sh` |
| PNG preview | `/Users/ameerataqi/Desktop/Operation/prototype/blender/renders/data_center_v01.png` (~1.9 MB, 1920×1080) |
| Optimized GLB | `/Users/ameerataqi/Desktop/Operation/prototype/blender/exports/data_center_v01.glb` (~2.6 MB) |

## GLB validation

```
meshes: 1083
materials: 11
size_bytes: 2677560
ok: true
```

## Asset contents

- 3 open-front server racks with 18 units each
- Faceplates, vents, handles, status LEDs, cyan accent strips
- Side bay grooves / accents (readable in isometric)
- Beveled metallic dark-blue enclosure
- Illuminated cyan platform + top caps
- Studio + cyan rim + front-fill lighting
- Isometric camera, Cycles Metal render

## Regenerate

```bash
/Users/ameerataqi/Desktop/Operation/prototype/blender/scripts/run_data_center.sh
```

## Blocked until approval

Copy GLB into `prototype/assets/models/` and wire Three.js **only after** explicit approval.
