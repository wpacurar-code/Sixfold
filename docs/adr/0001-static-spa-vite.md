# 0001. Static SPA on Vite instead of a server framework

- Status: Accepted
- Date: 2026-12-10

## Context

Sixfold has no accounts, no server-side secrets and no user-generated content stored centrally.
All reference data is public and changes only when the games do. Teams live in the browser and
travel via share links. SEO is irrelevant for an interactive tool.

## Decision

Build a client-rendered single-page application with Vite 8, React 19 and TypeScript, deployed
as static files. No Next.js/Remix/SSR.

## Consequences

- Deploys to any static host or CDN; trivially cacheable; works offline as a PWA.
- Fewer moving parts (no server runtime, no hydration concerns).
- First paint depends on JS; mitigated by route-level code splitting, a small entry bundle
  (budget enforced with `size-limit`) and skeletons that match final layout.
- If accounts or server-side features are ever needed, an API can be added without changing the
  client architecture.
