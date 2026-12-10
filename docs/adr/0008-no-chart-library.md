# 0008. No charting library; bespoke SVG visualisations

- Status: Accepted
- Date: 2026-12-10

## Context

The app needs a stat radar (hexagon), a weakness heatmap and a coverage grid. General-purpose
chart libraries add ~100 KB, impose their own styling, and fight the design tokens.

## Decision

Implement the three visualisations as small React components rendering SVG/CSS grids, styled
with the design tokens.

## Consequences

- Smaller bundle, pixel-level control, identical rendering in the PNG export.
- Accessibility is our responsibility: every visual has a text alternative and never encodes
  meaning by colour alone (multipliers are printed in heatmap cells).
