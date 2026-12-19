# Blender Asset Pipeline

Automated Blender CLI + `bpy` pipeline for Operations Monitoring Center 3D assets.

**Does not modify** the dashboard, Three.js scene, or Live Network Topology.

## Environment

| Item | Value |
|------|-------|
| Blender | `/Applications/Blender.app/Contents/MacOS/Blender` |
| Verified | 5.3.0 (background Python OK) |

Override binary with `BLENDER_BIN` if needed.

## Layout

```
blender/
  pipeline/common.py          # Materials, lighting, camera, export, GLB validation
  scripts/
    generate_data_center.py   # Data Center generator
    run_data_center.sh        # CLI wrapper
  assets/data_center/         # Editable .blend files
  renders/                    # PNG preview renders
  exports/                    # Optimized .glb outputs
```

## Generate Data Center (Phase 1 asset)

```bash
cd prototype/blender
chmod +x scripts/run_data_center.sh
./scripts/run_data_center.sh
```

Or:

```bash
/Applications/Blender.app/Contents/MacOS/Blender --background \
  --python scripts/generate_data_center.py
```

### Deliverables

| File | Description |
|------|-------------|
| `assets/data_center/data_center_v01.blend` | Editable Blender project |
| `renders/data_center_v01.png` | Cycles PNG preview (isometric) |
| `exports/data_center_v01.glb` | Optimized GLB (meshes + materials) |

Dashboard path `prototype/assets/models/data_center_v01.glb` is **not** overwritten until you approve integration.

## Notes

- Uses Cycles with Metal GPU when available.
- Materials are Principled BSDF (metallic + cyan emission).
- Studio area lights + dark world; Filmic view transform.
- GLB export selects mesh objects only (no empty Scene export).
