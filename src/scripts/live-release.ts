// Keeps the version and the download links current between site builds.
//
// The build writes the release it saw into <meta name="forgeloop-release">. Here the browser asks GitHub for the
// latest release (public API, no token; the answer is kept for 30 minutes across tabs, because GitHub allows an
// anonymous visitor only 60 calls an hour) and, when it is newer, or the build saw none, rewrites:
//   [data-live-version-text]       text → the tag (e.g. v0.7.0)
//   [data-dl="linux.appimage"]     href → that file (keys: linux.appimage, linux.deb, mac.arm.dmg, mac.arm.zip,
//                                  mac.intel.dmg, mac.intel.zip); [data-dl-size="…same key"] text → its size
//   [data-live-release-link]       href → the release page
// Any failure leaves the page as built.

import { REPO_API } from '../lib/links';
import { isNewer, pickDownloads, formatSize, type Asset, type Downloads } from '../lib/release';

interface Latest {
  tag: string;
  url: string;
  assets: Asset[];
}

const CACHE_KEY = 'forgeloop-latest-release';
const CACHE_MS = 30 * 60 * 1000;

async function fetchLatest(): Promise<Latest | null> {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      const { at, data } = JSON.parse(cached) as { at: number; data: Latest };
      if (Date.now() - at < CACHE_MS) return data;
    }
  } catch {
    /* No storage: just fetch. */
  }

  try {
    const res = await fetch(`${REPO_API}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const r = (await res.json()) as {
      tag_name?: unknown;
      html_url?: unknown;
      assets?: { name?: unknown; browser_download_url?: unknown; size?: unknown }[];
    };
    if (typeof r.tag_name !== 'string' || typeof r.html_url !== 'string') return null;
    const data: Latest = {
      tag: r.tag_name,
      url: r.html_url,
      assets: (r.assets ?? []).flatMap((a) =>
        typeof a.name === 'string' && typeof a.browser_download_url === 'string'
          ? [{ name: a.name, url: a.browser_download_url, size: typeof a.size === 'number' ? a.size : 0 }]
          : [],
      ),
    };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data }));
    } catch {
      /* ignore */
    }
    return data;
  } catch {
    return null;
  }
}

/** Only links to this repository's release files are ever written into the page. */
const isReleaseFile = (url: string) =>
  /^https:\/\/github\.com\/nevespvasco\/forgeloop\/releases\/download\/[^/?#]+\/[^/?#]+$/.test(url);

function lookup(d: Downloads, key: string): Asset | undefined {
  const [os, a, b] = key.split('.');
  if (os === 'linux') return a === 'appimage' ? d.linux.appimage : a === 'deb' ? d.linux.deb : undefined;
  if (os === 'mac') {
    const chip = a === 'arm' ? d.mac.arm : a === 'intel' ? d.mac.intel : undefined;
    return b === 'dmg' ? chip?.dmg : b === 'zip' ? chip?.zip : undefined;
  }
  return undefined;
}

export function apply(latest: Latest) {
  const downloads = pickDownloads(latest.assets.filter((a) => isReleaseFile(a.url)));
  document.querySelectorAll<HTMLElement>('[data-live-version-text]').forEach((el) => (el.textContent = latest.tag));
  document.querySelectorAll<HTMLAnchorElement>('[data-dl]').forEach((el) => {
    const asset = lookup(downloads, el.dataset.dl ?? '');
    if (asset) el.href = asset.url;
  });
  document.querySelectorAll<HTMLElement>('[data-dl-size]').forEach((el) => {
    const asset = lookup(downloads, el.dataset.dlSize ?? '');
    if (asset) el.textContent = formatSize(asset.size);
  });
  if (/^https:\/\/github\.com\/nevespvasco\/forgeloop\/releases\//.test(latest.url)) {
    document
      .querySelectorAll<HTMLAnchorElement>('[data-live-release-link]')
      .forEach((el) => (el.href = latest.url));
  }
  document.documentElement.dataset.liveRelease = latest.tag;
}

async function main() {
  const built = document.querySelector('meta[name="forgeloop-release"]')?.getAttribute('content') ?? '';
  const latest = await fetchLatest();
  if (latest && (!built || isNewer(latest.tag, built))) apply(latest);
}

void main();
