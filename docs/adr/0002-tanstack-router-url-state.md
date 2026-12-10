# 0002. TanStack Router with URL-owned UI state

- Status: Accepted
- Date: 2026-12-10

## Context

Builders live in filters: game, dex toggles, type/generation filters, sort order and the slot
being edited. Users expect reload, back/forward and copy-paste of a URL to restore that view.

## Decision

Use TanStack Router (file-based routes, generated route tree) and treat the URL as the source of
truth for view state. Search params are validated with Zod schemas (`validateSearch`), so every
component reads fully typed, defaulted values. Route loaders call `queryClient.ensureQueryData`
so data is prefetched on navigation intent.

State ownership:

| State                          | Owner                                |
| ------------------------------ | ------------------------------------ |
| Filters, sort, selected slot   | URL search params                    |
| Teams                          | Zustand store persisted to storage   |
| Reference data                 | TanStack Query cache (never stale)   |
| Ephemeral UI (open popovers)   | Component state                      |

## Consequences

- Typed links and params catch broken navigation at compile time.
- Shareable, bookmarkable views for free.
- A generated `routeTree.gen.ts` is committed and excluded from lint/format.
