# forgeloop-site

The website for [Forgeloop](https://github.com/nevespvasco/forgeloop): what the app does, shown with animated
pictures of its own UI, plus downloads and the changelog. Static [Astro](https://astro.build) site, no framework on
the client, no cookies, no analytics.

```bash
npm install
npm run dev        # http://localhost:4321
npm test           # changelog parser and download picker, against fixtures (no network)
npm run check      # astro check (types)
npm run build      # static site in dist/, reads GitHub at build time
npm run preview    # serve dist/
```

## How it stays in sync with the app

The site never copies release data by hand. Three things keep it current:

1. **At build time** `src/lib/github.ts` reads the app's releases from the GitHub API (download links, sizes,
   dates) and `CHANGELOG.md` from the app's `main` branch (the changelog page and "What's new"). If
   `CHANGELOG.md` cannot be read, the notes inside the GitHub releases are used. If GitHub cannot be reached, the
   build still passes and the pages link to GitHub Releases instead. Set `GITHUB_TOKEN` to avoid the anonymous
   rate limit (CI does).
2. **In the browser** `src/scripts/live-release.ts` asks GitHub for the latest release once per session. If it is
   newer than the one the page was built with, the version and the download links switch to it. A release
   published a minute ago is downloadable before the site is rebuilt.
3. **On every release** the app's `.github/workflows/release.yml` calls a Vercel deploy hook after the packages
   are attached, so the changelog and "What's new" are rebuilt too.

### Setting up the deploy hook (once)

1. Import this repository in Vercel (framework: Astro; `vercel.json` sets the rest). Optionally set `SITE_URL`
   to the final address, and `GITHUB_TOKEN` to a read-only token for the build.
2. In the Vercel project: **Settings → Git → Deploy Hooks**, create a hook for the `main` branch and copy its URL.
3. In the app repository (`nevespvasco/forgeloop`): **Settings → Secrets and variables → Actions → New repository
   secret**, name `VERCEL_DEPLOY_HOOK`, value the hook URL.

Without the secret the release workflow skips the call; the in-browser refresh still keeps downloads current.

## Layout

```
src/lib/          links, release helpers (browser-safe), changelog parser, build-time GitHub fetch, tests
src/scripts/      site chrome, the mockup runtime, the live release refresh
src/styles/       tokens.css (copied from the app), global.css (site layer), mock.css (mockup primitives)
src/components/   header, footer, download button, feature row, icons, logo
src/components/mock/   AppWindow + one animated mockup per feature
src/pages/        index, download, changelog, 404
scripts/og-card.html   source of public/og.png
```

## The design system

`src/styles/tokens.css` is a copy of the app's `src/renderer/src/styles/tokens.css`: same warm-graphite neutrals,
one orange accent for what you can act on, run-state colours, Inter and JetBrains Mono. Change the app first, then
copy the file here. The icon paths in `Icon.astro` are the app's own set.
The light/dark switch is the app's circular reveal (`src/scripts/theme-transition.ts` is a copy of the app's
`themeTransition.ts`, with the matching CSS at the end of `global.css`); it falls back to an instant switch without the
View Transitions API or under reduced motion.

## Mockups

Each mockup in `src/components/mock/` is plain HTML and CSS whose default markup is the finished frame, so it
reads without JavaScript, under reduced motion and when a visitor pauses animations (the button in the header).
`src/scripts/mocks.ts` drives them with one clock: time only moves while a mockup is on screen and the tab is
visible. A mockup declares its timeline with data attributes (`data-at`, `data-states`, `data-type-at`,
`data-count-at`), documented at the top of that file. Mockups are `aria-hidden`; the text beside each one says
everything it shows.

Copy comes from the app's README and CHANGELOG. Keep the product original: do not name or compare to other
products.
