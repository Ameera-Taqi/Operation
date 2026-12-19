# `src/app` — application source

Established in M1 as a documented structure. `core/` holds the domain (M2) and the providers,
state and localization (M3); no charts, Three.js code or dashboard features exist yet. Each area
is filled by the milestone named in its README (see `docs/ROADMAP.md`).

| Area             | Responsibility                                                                     | Filled in |
| ---------------- | ---------------------------------------------------------------------------------- | --------- |
| `core/`          | Framework-agnostic domain, simulation, provider contract, state, i18n, debug hooks | M2, M3    |
| `shared/`        | Reusable presentational building blocks (components, directives, pipes)            | M4+       |
| `visualization/` | Three.js scene engine, ECharts integration, their Angular wrappers                 | M5, M6    |
| `features/`      | Routed pages; one folder per top-navigation section                                | M4+       |

## Dependency rules

Imports may only point downwards in this list:

1. `features/*` → `visualization/`, `shared/`, `core/`
2. `visualization/` → `shared/`, `core/`
3. `shared/` → `core/models` only
4. `core/` → nothing in `src/app` outside `core/`

Additional rules:

- Features never import from other features; shared behaviour moves to `shared/` or `core/`.
- `core/models` and `core/domain` stay free of Angular imports so they can be parity-tested
  against `legacy/scripts/` in plain Vitest.
- All components are standalone; the application is zoneless (no `zone.js`).
- Simulated data must remain identifiable as simulated (`isSimulated`), as in the legacy app.
- `integration-harness/` (M3) is a temporary, unstyled integration check of providers, stores and
  localization. It is not a feature or a design and is removed when the M4 dashboard shell exists.
