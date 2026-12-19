// Minimal typing for the environment variables read by playwright.config.ts, so the E2E
// TypeScript check does not require adding @types/node as a dependency.
declare const process: { readonly env: Readonly<Record<string, string | undefined>> };
