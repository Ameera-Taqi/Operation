# `features/` — routed pages

Empty in M1; no routes are registered. One folder per top-navigation section, each lazy-loaded
from `app.routes.ts` once implemented.

| Folder            | Section                   | Status                                                             |
| ----------------- | ------------------------- | ------------------------------------------------------------------ |
| `dashboard/`      | Main operations dashboard | M4 onwards, after Design System approval (M3.5)                    |
| `infrastructure/` | Infrastructure            | Internal page — blocked until the dashboard is explicitly approved |
| `network/`        | Network                   | Internal page — blocked until the dashboard is explicitly approved |
| `cybersecurity/`  | Cybersecurity             | Internal page — blocked until the dashboard is explicitly approved |
| `alerts/`         | Alerts                    | Internal page — blocked until the dashboard is explicitly approved |
| `reports/`        | Reports                   | Internal page — blocked until the dashboard is explicitly approved |

Features compose `shared/` and `visualization/` and read state from `core/state`; they never
import from each other.
