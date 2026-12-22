# `public/assets` — static runtime assets

Copied to the build output at `/assets/…` (`angular.json` excludes `README.md` and `.gitkeep`).
`i18n/` is generated in M3 by `npm run i18n:extract`; do not edit it by hand.

| Folder    | Content                                  | Source                                                                                                                   | Milestone |
| --------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------- |
| `models/` | GLB models (`library/`: the 11 area models) | Copied unchanged from `blender/library/glb/` (identical to `legacy/assets/models/library/`); `npm run assets:check` verifies them against the Blender export and the M0 manifest. Never regenerated or edited. | M6.1      |
| `images/` | Raster and SVG images                    | —                                                                                                                        | M4+       |
| `i18n/`   | Translation files (`ar.json`, `en.json`) | `legacy/scripts/translations.js`                                                                                         | M3        |
