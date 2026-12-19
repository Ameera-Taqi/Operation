# Relocation report — `~/Desktop/Operation` → `~/Developer/Operation`

Executed 2026-12-19, 22:14–22:35 (UTC+3), after explicit owner approval (including the Step 5 path
fixes). The original project was not modified or deleted. Nothing was installed and nothing was
pushed. M1 was not resumed, and M2 was not begun.

## Records in this folder

| Path | Content |
|---|---|
| `manifests/source/` | Original tree before the copy: SHA-256 of every file, type and mode of every entry, size and mtime, symlink targets, counts, Git state, and `git fsck --full --strict` output. |
| `manifests/destination-prefix/` | The copy immediately after `ditto`, before any change. |
| `manifests/destination-final/` | The copy after the path fixes, the commit and the context docs (taken before this folder existed, so it does not list itself). |
| `manifests/source-after/` | The original, re-checked after all work was done. |
| `tools/manifest.sh`, `tools/smoke-relocated.mjs` | The scripts used. |
| `smoke/` | Smoke-test result JSON and 4 screenshots taken from the new location. |
| `RECORDS.sha256` | Checksums of all files in this folder, except this report and `RECORDS.sha256` itself. |

The M0 baseline manifest `backups/omc-baseline-2026-12-19.files.sha256` (540 entries) was **not**
modified. It still uses the pre-M0 `prototype/` paths; map them with `docs/migration/PATH-MAP.md`.

## Steps and results

| Step | Action | Result |
|---|---|---|
| 1. Pre-flight | Stopped the legacy `serve` on :4173 (PIDs 21347/21644, cwd `~/Desktop/Operation/legacy`). Checked for iCloud dataless files. Recorded the Git state. | Server stopped. 0 dataless files. HEAD `c7916a8`, 12 untracked entries, no remotes, no worktrees, `fsck` clean. Free space 4.3 GB. |
| 2. Source manifest | `manifest.sh` on the original. | 1,048 files, 326 dirs, 4 symlinks, 421,617,808 bytes. `.git/index` hash unchanged after Git ran. |
| 3. Copy | `mkdir -p ~/Developer && ditto ~/Desktop/Operation ~/Developer/Operation` | Done in 3.1 s. |
| 4a. Copy vs original | Compared all manifests. | **Identical**: file checksums, modes, sizes and mtimes, symlinks, counts, Git refs, tags, log, status, `fsck`. The only difference was the expected worktree path line. |
| 4b. Backup archive | `gzip -t`, archive SHA-256, full extraction to `/tmp` and per-file check against the 540-entry baseline manifest; scratch removed. | gzip OK. Archive `390cfbe7…` OK. 540/540 OK, 540 files restored. |
| 4c. Baseline manifest vs tree | Mapped `prototype/blender/`→`blender/` and `prototype/`→`legacy/`. | 540/540 OK. |
| 4d. iCloud / file provider | Finder settings, extended attributes on the destination, its parents and every entry, and the real path. | Details below. Outside iCloud. |
| 5. Path fixes (copy only) | Two docs (committed) and two symlinks (untracked). | Details below. |
| 6. Smoke test | `tools/backup/smoke-restored.mjs legacy` and `tools/smoke-relocated.mjs`, both using only `legacy/node_modules`. | Pass. Details below. |
| 7. Context docs | `docs/PROJECT-CONTEXT.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `DECISIONS.md`, `HANDOVER.md`, and `docs/design-references/` (2 images). | Written, uncommitted. |
| Final | Re-checked the original; final manifest of the copy; process check. | Original **unchanged** (all manifests identical). Details below. |

## iCloud verification

- `FXICloudDriveDesktop = 1` and `FXICloudDriveDocuments = 1`: only Desktop and Documents sync.
- `~/Desktop` carries `com.apple.file-provider-domain-id` and `com.apple.fileprovider.detached#B`,
  which make it the iCloud file-provider root.
- `~` has no file-provider attributes. `~/Developer` has `com.apple.provenance` only.
  `~/Developer/Operation` has `com.apple.macl` and `com.apple.provenance` only. Neither is iCloud-related.
- `pwd -P` is `/Users/ameerataqi/Developer/Operation`, which is not under `~/Desktop`, `~/Documents`
  or `~/Library/Mobile Documents`.
- One inherited attribute exists inside the copy: `com.apple.fileprovider.dir#N` on
  `.git/cursor/crepe/e1adf4a…/`. That is Cursor's code-search index folder, not project content.
  The same attribute exists in the original. It is an iCloud item-ID tag that has no effect outside
  a file-provider domain. It was left as copied.

## Intentional differences: copy vs original

Taken from `manifests/source` vs `manifests/destination-final`: 0 files removed, 0 permission
changes, 14 files added, 7 files changed, 2 symlinks retargeted.

| Kind | Path | Reason |
|---|---|---|
| Changed (committed) | `blender/DATA_CENTER_DELIVERABLES.md` | 7 absolute `/Users/…/Desktop/Operation/prototype/blender/…` paths became paths relative to `blender/`. The column header was changed from "Absolute path" to "Path (relative to `blender/`)". The regenerate command now runs from the project root. All 6 deliverables resolve. |
| Changed (committed) | `blender/library/showcase/contact_sheet.html` | 11 `file:///…/prototype/blender/library/renders/*.png` links became `../renders/*.png`. All 11 resolve. |
| Changed (Git internals) | `.git/COMMIT_EDITMSG`, `.git/index`, `.git/logs/HEAD`, `.git/logs/refs/heads/main`, `.git/refs/heads/main` | The commit `b3dc053`. |
| Added (Git objects) | 7 files in `.git/objects/` | The commit, its trees and the 2 new blobs. |
| Retargeted symlink (untracked) | `docs/migration/m0/legacy-regression-postmove/run/node_modules` | From `/Users/ameerataqi/Desktop/Operation/legacy/node_modules` to `../../../../../legacy/node_modules`. Resolves. |
| Retargeted symlink (untracked) | `docs/migration/m0/legacy-regression-postmove/retry/node_modules` | Same as above. |
| Added (uncommitted) | `docs/PROJECT-CONTEXT.md`, `ARCHITECTURE.md`, `ROADMAP.md`, `DECISIONS.md`, `HANDOVER.md` | Context preservation, as requested. |
| Added (uncommitted) | `docs/design-references/asset-library-concept-reference_2026-12-18.jpg` (`0b0df892…`), `docs/design-references/live-topology-mesh-reference_2026-12-19.jpg` (`d7535354…`) | Byte-exact copies of reference images the owner uploaded, which were previously stored only in Cursor's workspace store. |
| Added (uncommitted) | `docs/migration/relocation/` | This report and its records. |

Unchanged, verified by checksum: all 28 `.glb`, all 13 `.blend`, all 442 files under `legacy/` and
all 4 files under `backups/`. The commit made by the relocation is:

```
b3dc053 relocation: replace absolute paths with relative
```

The original remains at `c7916a8`. The baseline tag `baseline/pre-angular` (annotated tag object
`a23065d`, pointing at `e1adf4a`) is unchanged in both.

Remaining absolute paths, intentionally not changed because they are historical records:
- logs in `docs/migration/m0/legacy-regression*/` (they record where the tests ran);
- `blender/library/showcase/contact_sheet.mjs`, which computes `file://` paths at run time and is
  correct for any location.

## Smoke test (from `~/Developer/Operation/legacy`)

- `tools/backup/smoke-restored.mjs legacy` returned scenario `normal`, 11 asset-rail entries,
  16 KPI elements, the canvas present, `ar`/`rtl`, and 0 page errors.
- `tools/smoke-relocated.mjs` served `legacy/` with its own `serve.json` on :4173 and ran two passes.
  - **1920×1080 in Arabic and 1440×900 in English:** scenario `normal`; `isSimulated` true;
    11 rail entries; canvas present; correct `lang`/`dir`.
  - **Data Center model:** GLB `./assets/models/library/data_center_v01.glb` status `ready`
    (12 meshes, 28,640 triangles).
  - **Models:** 11/11 GLB responses returned HTTP 200.
  - **Topology mode:** activates.
  - **Errors:** 0 page errors, 0 console errors, 0 failed requests.
  - **Screenshots:** in `smoke/`.
- Three.js still loads from the CDN import map, so the network was used for that only.

## Processes still referencing `~/Desktop/Operation` (checked at the end)

| Process | Reference | Action |
|---|---|---|
| Cursor IDE window, extension hosts and helpers (PIDs 16656, 17384, 20214, 20311, 20570, 62534) | cwd, and the open code-search index `.git/cursor/crepe/…` | Released when the old window is closed and `~/Developer/Operation` is opened. Not killed, because the current session runs in this window. |
| `cursor-agent worker` (PID 77426, since 2026-12-18), `--worker-dir /Users/ameerataqi/Desktop/Operation` | cwd | Cursor's background-agent worker for the old folder. It may serve this session, so it was not stopped. Retire or re-register it for the new folder from Cursor. |
| Legacy dev server | — | Stopped in Step 1. Nothing listens on :4173 or :4180. |
| Other listeners (:4000, :8099) | `~/Desktop/bader project apps/splitpay` | Unrelated project. |

Cursor may keep writing to its own index under the original's `.git/cursor/` while the old window
is open. That folder is Cursor metadata, not project content.

## Disk space

| Moment | Free on `/System/Volumes/Data` |
|---|---|
| Plan (earlier) | ≈4.9 GB |
| Pre-flight | 4.3 GB |
| After copy | 3.8 GB |
| End of relocation | 4.4 GB (macOS reclaimed purgeable space) |

The copy uses about 405 MB. Temporary verification files were removed. The original
(about 405 MB) can be freed by the owner after approval.
