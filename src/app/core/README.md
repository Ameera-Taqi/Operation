# `core/` — domain, data and application services

Empty in M1. Legacy references are the functional source of truth (`legacy/scripts/`).

| Folder       | Responsibility                                                                                                  | Legacy reference                                                                   | Milestone |
| ------------ | --------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------- |
| `models/`    | Typed domain models: assets, links, groups, alerts, actions, services, KPIs, scenarios, monitoring state        | `mock-data.js` shapes                                                              | M2        |
| `domain/`    | Pure functions: mock data, the ten simulation scenarios, monitoring-state derivation, selectors, KPI thresholds | `mock-data.js`, `simulation-engine.js`, `monitoring-state.js`, `kpi-thresholds.js` | M2        |
| `providers/` | Replaceable monitoring provider interface and the RxJS simulated provider                                       | `data-provider.js`                                                                 | M3        |
| `state/`     | Angular Signals stores built on the provider                                                                    | `app.js` state handling                                                            | M3        |
| `i18n/`      | Language service: single active language, Arabic RTL / English LTR, translation parity checks                   | `translations.js`                                                                  | M3        |
| `debug/`     | Opt-in test and diagnostics hooks (equivalent of `window.__omc`) for E2E and parity tests                       | `app.js` test hooks                                                                | M3+       |

Constraints: read-only platform (no remediation actions), no real backend integrations, simulated
data is always labelled as simulated.
