---
name: PromptVault
description: Minimal graphite, dusty plum, and saffron gold privacy firewall console.
colors:
  plum: "#6B5B7B"
  plum-tint: "#3A3342"
  charcoal-surface: "#2B2B2E"
  graphite-ground: "#1E1E21"
  recessed-well: "#232326"
  elevated-surface: "#343439"
  saffron-accent: "#F2C14E"
  saffron-tint: "#3B3424"
  ink-primary: "#F3F2F5"
  ink-secondary: "#CCC9D4"
  ink-muted: "#A8A5B2"
  hairline: "#3E3E44"
  hairline-strong: "#54545C"
  sage: "#7BC99F"
  sage-tint: "#24342B"
  coral: "#E87C7C"
  coral-tint: "#3B2628"
typography:
  headline:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  title:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.35
  body:
    fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
  mono:
    fontFamily: "ui-monospace, Cascadia Code, SF Mono, Consolas, monospace"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.6
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "14px"
  lg: "20px"
components:
  button-primary:
    backgroundColor: "{colors.saffron-accent}"
    textColor: "{colors.graphite-ground}"
    rounded: "{rounded.md}"
    padding: "6px 14px"
  button-secondary:
    backgroundColor: "{colors.plum-tint}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  panel:
    backgroundColor: "{colors.charcoal-surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "14px"
---

# Design System: PromptVault

## Overview

**Creative North Star: "Minimal Graphite & Plum Studio"**

PromptVault is an operator workbench designed for speed, scannability, and zero visual noise. Solid neutral charcoal grounds carry a three-column inspection workspace without gradients, neon glows, pulsing indicators, or explanatory chrome.

**Key Characteristics:**
- Flat tonal surfaces anchored by warm charcoal (`#2B2B2E`) and muted dusty plum (`#6B5B7B`).
- Saffron gold (`#F2C14E`) reserved strictly for the primary action and masked token/decoy highlights.
- Terse interface labels (`12px` floor) paired with tabular monospace for payloads, hashes, and audit rows.

## Colors

Three user-pinned brand roles organize the interface alongside muted semantic states.

### Primary
- **Dusty Plum** (`#6B5B7B`): Active segmented controls, primary tab selection, brand mark container, and secondary action borders (`#3A3342` tinted fill).

### Secondary
- **Saffron Gold** (`#F2C14E`): Primary CTA fill (`Sanitize & Send`), active input focus border, and masked decoy/tag chip foreground (`#3B3424` tinted fill).

### Neutral
- **Graphite Ground** (`#1E1E21`): Main page canvas.
- **Warm Charcoal** (`#2B2B2E`): Sticky header, workbench panels, telemetry bar, audit drawer, and self-test dialog.
- **Recessed Well** (`#232326`): Code textareas, `<pre>` payload wells, and scrollable tables.
- **Hairline Border** (`#3E3E44`): Structural 1px panel, toolbar, and table dividers (`#54545C` for elevated controls).
- **Warm Off-White / Stone** (`#F3F2F5`, `#CCC9D4`, `#A8A5B2`): High-contrast text ramp exceeding 4.5:1 on charcoal and plum surfaces.

### Named Rules
**The Flat-Surface Rule.** Every container uses a solid hex fill; linear gradients, radial gradients, and purple-tinted glows are banned.
**The Signal-Only Accent Rule.** Saffron gold (`#F2C14E`) appears only on the primary submission button, focus rings, and redacted tokens/decoys.

## Typography

**Display & Body Font:** `system-ui, -apple-system, Segoe UI, sans-serif`
**Mono Font:** `ui-monospace, Cascadia Code, SF Mono, Consolas, monospace`

### Hierarchy
- **Headline (`h1`):** `600` weight, `18px`, `-0.015em` tracking for the `PromptVault` header title.
- **Title (`h2`):** `600` weight, `14px` for panel headers (`Input`, `Sanitized`, `Output`) and modal title (`Firewall Self-Test`).
- **Body / Controls:** `400`/`500` weight, `12px` minimum floor for buttons, tabs, table headers, and status pills.
- **Code / Data:** `13px` (`12px` in tables) monospace with `tabular-nums` for payloads, counts, and timestamps.

## Layout

Sticky single-row `52px` header above a fluid `max-w-[1800px]` container (`20px` horizontal padding). Below `1280px` (`xl`), the three-column grid (`16px` gap) stacks vertically; at `1280px+`, `Input`, `Sanitized`, and `Output` sit side by side above a single-line Telemetry Bar and a collapsible `Audit Log` drawer.

## Elevation & Depth

Depth relies on flat tonal stepping (`#1E1E21` ground -> `#2B2B2E` panel -> `#232326` recessed code well) and `1px` `#3E3E44` hairlines rather than drop shadows. Only transient overlays (`Toast` and `Firewall Self-Test` dialog) carry elevation shadows.

## Shapes

Restrained `6px` (`rounded-md`) corners for buttons, inputs, tabs, and chips; `8px` (`rounded-lg`) for primary panels and telemetry bars. Zero circular pill bloat on buttons.

## Components

### Buttons
- **Primary (`Sanitize & Send`):** Solid saffron gold (`#F2C14E`) with `#1E1E21` ink, `6px` radius, `6px 14px` padding.
- **Secondary (`Mask Only`, `Export Report`, `Add`, `Restore`, `Re-run`):** Dusty plum tint (`#3A3342`) or solid `#6B5B7B` with `#F3F2F5` text.
- **Utility (`Upload`, `Paste`, `Copy`, `Save`, `Self-Test`):** Recessed `#232326` fill, `1px` `#3E3E44` border, `#343439` hover.
- **Danger (`Purge`):** `1px` `#E87C7C` muted coral border and text, `#3B2628` hover fill.

### Chips
- **Masked Token / Decoy:** `#3B3424` fill, `#F2C14E` monospace text, `1px` `#F2C14E` 45%-opacity border, `4px` radius.
- **Restored Secret:** `#24342B` sage-tinted fill, `#7BC99F` monospace text, `1px` `#7BC99F` 35%-opacity border.

### Cards / Containers
- **Panel:** `#2B2B2E` background, `1px` `#3E3E44` border, `8px` radius, flat `14px` body padding; sub-drawers (`Custom Rules`, `Re-hydrate Snippet`) separate via a top `1px` hairline rather than nested cards.

## Do's and Don'ts

### Do:
- **Do** keep all controls flat, quiet, and readable at `12px` or larger.
- **Do** reserve `#F2C14E` exclusively for primary submission, focus, and redacted entity tokens.
- **Do** verify zero findings with `impeccable detect` after UI changes.

### Don't:
- **Don't** add radial/linear purple gradients, box-shadow halos, or `animate-pulse` status dots.
- **Don't** use emojis, numbered section prefixes (`1 ·`), or explanatory filler subtitles.
- **Don't** render raw secret values in entity tables, audit tables, or compliance exports.
