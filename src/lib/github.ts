// Build-time data from the app's GitHub repository. Every function fails soft: the site always builds,
// and the pages fall back to links to GitHub when it cannot be reached.

import { REPO_API, RAW_CHANGELOG } from './links.ts';
import type { Release } from './release.ts';
import { parseChangelog, changelogFromReleases, type ChangelogEntry } from './changelog.ts';

export interface ReleaseWithBody extends Release {
  body: string;
}

interface GhRelease {
  tag_name: string;
  name: string | null;
  published_at: string;
  html_url: string;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
  assets: { name: string; browser_download_url: string; size: number }[];
}

const headers = (accept: string): Record<string, string> => {
  const token = process.env.GITHUB_TOKEN;
  return {
    Accept: accept,
    'User-Agent': 'forgeloop-site-build',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

let releasesCache: Promise<ReleaseWithBody[]> | undefined;

/** Published releases, newest first. Empty when GitHub cannot be reached. */
export function getReleases(): Promise<ReleaseWithBody[]> {
  releasesCache ??= (async () => {
    try {
      const res = await fetch(`${REPO_API}/releases?per_page=50`, {
        headers: headers('application/vnd.github+json'),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        console.warn(`[github] releases: GitHub answered ${res.status}; building without release data.`);
        return [];
      }
      const list = (await res.json()) as GhRelease[];
      return list
        .filter((r) => !r.draft && !r.prerelease)
        .map((r) => ({
          tag: r.tag_name,
          name: r.name || r.tag_name,
          date: r.published_at,
          url: r.html_url,
          body: r.body ?? '',
          assets: r.assets.map((a) => ({ name: a.name, url: a.browser_download_url, size: a.size })),
        }));
    } catch (err) {
      console.warn(`[github] releases: could not reach GitHub (${String(err)}); building without release data.`);
      return [];
    }
  })();
  return releasesCache;
}

export async function getLatest(): Promise<ReleaseWithBody | undefined> {
  return (await getReleases())[0];
}

export interface Changelog {
  entries: ChangelogEntry[];
  source: 'changelog' | 'releases' | 'none';
}

let changelogCache: Promise<Changelog> | undefined;

/** CHANGELOG.md from the app's main branch; the release notes when it cannot be read. */
export function getChangelog(): Promise<Changelog> {
  changelogCache ??= (async () => {
    try {
      const res = await fetch(RAW_CHANGELOG, {
        headers: { 'User-Agent': 'forgeloop-site-build' },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.ok) {
        const entries = parseChangelog(await res.text());
        if (entries.length > 0) return { entries, source: 'changelog' };
      }
      console.warn(`[github] CHANGELOG.md: answered ${res.status}; using release notes.`);
    } catch (err) {
      console.warn(`[github] CHANGELOG.md: could not be read (${String(err)}); using release notes.`);
    }
    const entries = changelogFromReleases(await getReleases());
    return { entries, source: entries.length > 0 ? 'releases' : 'none' };
  })();
  return changelogCache;
}
