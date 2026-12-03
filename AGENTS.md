# AGENTS.md

Instructions for AI coding agents working on the Forgeloop website. Read [README.md](README.md) first.

## Commands

```bash
npm run dev      # dev server (use background mode in agent sessions)
npm test         # node --test src/lib/*.test.ts: run after touching src/lib
npm run check    # astro check: run before every commit
npm run build    # reads GitHub; must pass offline too (fail-soft)
```

## Rules

* **Facts come from the app.** Feature copy is taken from the app's README and CHANGELOG
  (`nevespvasco/forgeloop`). Do not invent features, numbers or claims. Release data is never hard-coded: it comes
  from `src/lib/github.ts` at build time and `src/scripts/live-release.ts` in the browser.
* **One design system.** Colours, type, spacing, radii and easing come from `src/styles/tokens.css`, a copy of the
  app's tokens. No raw colours in components (the brand gradient in `global.css` and the mark's own SVG are the
  exceptions). The accent marks only what can be acted on.
* **Mockups** show the finished frame by default and animate only through `src/scripts/mocks.ts`
  (`is-anim`, `sN` classes, `data-states`, typing and counters). Animate transform and opacity, never layout.
  They are `aria-hidden`; the text next to each must carry the meaning. Respect reduced motion and the pause button.
* **Fail soft.** Every network read at build time or in the browser must leave a working page when it fails.
  The browser only writes links that point at this repository's release files.
* **No tracking.** No analytics, no cookies, no third-party scripts or fonts from a CDN (fonts are bundled).
* **Keep the product original**: do not name, copy from or compare to other products in copy, code or commits.
* `src/lib/release.ts` and `src/lib/changelog.ts` stay free of Node and network APIs; add tests there first.
