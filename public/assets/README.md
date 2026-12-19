# `public/assets` — static runtime assets

Copied to the build output at `/assets/…` (`angular.json` excludes `README.md` and `.gitkeep`).
Empty in M1.

| Folder    | Content                                  | Source                                                                                                                   | Milestone |
| --------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------- |
| `models/` | GLB models                               | Copied unchanged from `legacy/assets/models/` (checksums verified against the M0 manifest). Never regenerated or edited. | M6        |
| `images/` | Raster and SVG images                    | —                                                                                                                        | M4+       |
| `i18n/`   | Translation files (`ar.json`, `en.json`) | `legacy/scripts/translations.js`                                                                                         | M3        |
