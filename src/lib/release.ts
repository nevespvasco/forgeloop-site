// Release helpers shared by the build and the browser. No network and no Node APIs here:
// fetching lives in github.ts (build) and LiveRelease.astro (browser).

export interface Asset {
  name: string;
  url: string;
  size: number;
}

export interface Release {
  tag: string;
  name: string;
  date: string;
  url: string;
  assets: Asset[];
}

export interface MacBuild {
  dmg?: Asset;
  zip?: Asset;
}

export interface Downloads {
  linux: { appimage?: Asset; deb?: Asset };
  mac: { arm?: MacBuild; intel?: MacBuild };
}

export type Os = 'linux' | 'mac' | 'other';

const find = (assets: Asset[], test: (n: string) => boolean) => assets.find((a) => test(a.name));

function macBuild(assets: Asset[], chip: RegExp): MacBuild | undefined {
  const dmg = find(assets, (n) => n.endsWith('.dmg') && chip.test(n));
  const zip = find(assets, (n) => n.endsWith('.zip') && /-mac-/.test(n) && chip.test(n));
  return dmg || zip ? { dmg, zip } : undefined;
}

/** One installer per system, format and chip, chosen by file name (`Forgeloop-<v>-linux-…`, `-mac-arm64`, `-mac-x64`). */
export function pickDownloads(assets: Asset[]): Downloads {
  return {
    linux: {
      appimage: find(assets, (n) => n.endsWith('.AppImage')),
      deb: find(assets, (n) => n.endsWith('.deb')),
    },
    mac: {
      arm: macBuild(assets, /arm64/),
      intel: macBuild(assets, /x64|intel/i),
    },
  };
}

function parts(tag: string): number[] | null {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(tag.trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** True when tag `a` is a later version than tag `b`. Unparseable tags are never newer. */
export function isNewer(a: string, b: string): boolean {
  const pa = parts(a);
  const pb = parts(b);
  if (!pa || !pb) return false;
  for (let i = 0; i < 3; i++) {
    if (pa[i]! !== pb[i]!) return pa[i]! > pb[i]!;
  }
  return false;
}

/**
 * The desktop system the visitor is on. Phones, tablets and Windows get "other": there is no build for them.
 * iPadOS reports a Mac user agent, so a Mac with a touch screen (`maxTouchPoints` > 1) is an iPad.
 */
export function detectOs(userAgent: string, maxTouchPoints = 0): Os {
  if (/Android|iPhone|iPad|iPod/i.test(userAgent)) return 'other';
  if (/Macintosh|Mac OS X/i.test(userAgent)) return maxTouchPoints > 1 ? 'other' : 'mac';
  if (/Linux|X11|CrOS/i.test(userAgent)) return 'linux';
  return 'other';
}

export const formatSize = (bytes: number) => `${Math.max(1, Math.round(bytes / 1_000_000))} MB`;

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
