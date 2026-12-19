# Design Specification — Phase 01 (Visual Correction)

Source of truth: `references/approved-dashboard.png` (Reference A)

## Correction summary

Mandatory visual fidelity pass addressing typography, layout proportions, identity tokens, fixed panel positions, and a rebuilt infrastructure 3D scene.

## Typography

| Role | Target (1920×1080) | Token / usage |
|------|--------------------|---------------|
| App title | 22–24px | `--font-size-title` (23px) |
| Navigation | 16px | `--font-size-lg` |
| Card headings | 18–20px | `--font-size-xl` / `--font-size-2xl` |
| Standard content | 14–16px | `--font-size-md` / `--font-size-base` |
| Secondary | 12–14px | `--font-size-xs` / `--font-size-sm` |
| Primary KPIs | 28–36px | `--font-size-kpi` (32px) |
| 3D labels | ~14–16px rendered | Canvas sprites (Cairo + Inter) |

Fonts: **Cairo** (Arabic), **Inter** (English).

Bilingual pattern: primary = active language; secondary = the other language (never duplicate Arabic as both lines).

## Layout (physical positions fixed)

Panel positions do **not** flip with language. Shell is always:

| Region | Target |
|--------|--------|
| Top nav | ~8.5vh |
| Main monitoring row | remaining after nav / bottom |
| Bottom analytics | ~25vh |
| Left column (health/stats/distribution) | ~19% |
| Center visualization | ~62% (flex) |
| Right column (alerts/actions) | ~19% |

Arabic applies `direction: rtl` **inside** panels/text only.

## Color tokens

| Token | Value |
|-------|-------|
| Main background | `#030D19` |
| Card background | `#071B2D` |
| Secondary surface | `#0B2238` |
| Panel border | `#123B59` |
| Primary cyan | `#27C5FF` |
| Primary blue | `#087FD8` |
| Primary text | `#F1F6FC` |
| Secondary text | `#A3B8CC` |
| Healthy | `#35DB65` |
| Warning | `#FFAD32` |
| Critical | `#FF414D` |

## Infrastructure visualization

- Dark metallic materials with cyan/blue emissive accents
- Status via LED indicators, link colors, and labels — **not** whole-object green tinting
- Detailed racks, firewall brick wall, cloud, shield, VPN lock, DB stacks, workstations, branch buildings
- Illuminated rectangular platforms
- Ambient + directional + point lighting; subtle bloom
- Controlled connection glow + directional pulses
- Restrained floor grid

## Live Network Topology

Independent dense node/edge graph in the same container; no infrastructure models.

## Health logic

Overall health considers asset statuses **and** active confirmed critical incidents. The dashboard will not report fully healthy while non-resolved critical operational incidents remain in the alert list.

## 3D assets

| Asset | Source |
|-------|--------|
| **Data Center (`dc-core`)** | Blender GLB `assets/models/data_center_v01.glb` via `GLTFLoader` (materials preserved) |
| Other infrastructure nodes | Custom multi-mesh PBR assemblies in `asset-factory.js` (unchanged) |

### Data Center GLB status

See `assets/models/DATA_CENTER_ASSET.md`. The checked-in `data_center_v01.glb` is currently an **empty Blender export** (0 meshes). Integration code is complete; a full re-export is required before visual parity with the approved Blender render can be validated.

## Known remaining differences vs Reference A

1. Non-rack assets are custom PBR assemblies, not identical to the illustrated reference artwork.
2. Mode switcher and scenario selector are Phase 01 requirements and are absent from the single-mode reference image.
3. Chart series are simulated shape matches, not digitized point-for-point from the reference.

Pixel-perfect accuracy is **not** claimed without screenshot comparison against Reference A.
