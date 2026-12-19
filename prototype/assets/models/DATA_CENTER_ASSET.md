# Data Center GLB Integration

## Expected asset

- Path: `assets/models/data_center_v01.glb`
- Loader: Three.js `GLTFLoader` via `createDataCenter()` in `scripts/asset-factory.js`
- Materials: preserved from Blender (no status-based rematerialization)
- Platform: authored in the GLB (no extra procedural plinth)
- Scale: bounding-box normalized to ~3.6 scene units, grounded at y=0, XZ-centered

## Current file status (blocking)

As of this integration, `data_center_v01.glb` is a **valid but empty** glTF 2.0 file:

- Size: **132 bytes**
- Generator: Khronos glTF Blender I/O v5.3.43
- Contents: `scenes: [{ name: "Scene" }]` only
- **Meshes: 0 · Nodes: 0 · Materials: 0 · Buffers: 0**

The browser loads the file without a network error, but nothing is rendered for the Data Center body. Selection LED + label still appear; connections still anchor to `dc-core`.

## Required Blender re-export

1. Open the approved Blender scene with the Data Center visible.
2. Select the Data Center root (including racks + illuminated platform).
3. File → Export → glTF 2.0 (`.glb`)
4. Enable:
   - Selected Objects (or ensure the full hierarchy is included)
   - Materials → Export
   - Images → Automatic / embed
   - Apply Modifiers
5. Replace `prototype/assets/models/data_center_v01.glb`
6. Confirm file size is typically hundreds of KB or more (not ~132 bytes).

## Lighting in the viewer

Infrastructure View uses:

- ACES Filmic tone mapping + sRGB output
- RoomEnvironment PMREM reflections
- Soft directional shadows
- Controlled UnrealBloomPass (high threshold for emissives)

## Scope

Only the Data Center (`dc-core`) uses this GLB. Other infrastructure models are unchanged.
