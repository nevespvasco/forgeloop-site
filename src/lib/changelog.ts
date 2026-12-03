// The app's CHANGELOG.md (Keep a Changelog format), split into one entry per version.
// Pure functions: fetching lives in changelog-source.ts so this part is testable without the network.

import { Marked, type Tokens } from 'marked';
import { repoFile } from './links.ts';

export interface ChangelogGroup {
  /** The `###` heading: Added, Changed, Fixed, Security, Removed, Deprecated. */
  kind: string;
  /** One markdown string per top-level bullet, continuation lines joined. */
  items: string[];
}

export interface ChangelogEntry {
  version: string;
  date: string | null;
  unreleased: boolean;
  /** Text in parentheses after the date, such as "internal, never published". */
  note: string | null;
  /** Paragraph text between the version heading and its first group. */
  intro: string;
  groups: ChangelogGroup[];
}

const VERSION_HEADING = /^## \[([^\]]+)\](?:\s*-\s*(\d{4}-\d{2}-\d{2}))?\s*(?:\(([^)]*)\))?/;
const GROUP_HEADING = /^###\s+(.+?)\s*$/;
const BULLET = /^[-*]\s+(.*)$/;

export function parseChangelog(markdown: string): ChangelogEntry[] {
  const entries: ChangelogEntry[] = [];
  let entry: ChangelogEntry | undefined;
  let group: ChangelogGroup | undefined;
  let intro: string[] = [];

  const closeEntry = () => {
    if (entry) entry.intro = intro.join(' ').trim();
    intro = [];
    group = undefined;
  };

  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trimEnd();
    const version = VERSION_HEADING.exec(line);
    if (version) {
      closeEntry();
      const name = version[1]!;
      const unreleased = name.toLowerCase() === 'unreleased';
      entry = {
        version: unreleased ? 'Unreleased' : name,
        date: version[2] ?? null,
        unreleased,
        note: version[3]?.trim() || null,
        intro: '',
        groups: [],
      };
      entries.push(entry);
      continue;
    }
    if (!entry) continue;

    const heading = GROUP_HEADING.exec(line);
    if (heading) {
      group = { kind: heading[1]!, items: [] };
      entry.groups.push(group);
      continue;
    }

    if (!group) {
      if (line.trim()) intro.push(line.trim());
      continue;
    }

    const bullet = BULLET.exec(line);
    if (bullet) {
      group.items.push(bullet[1]!);
    } else if (line.trim() && group.items.length > 0) {
      // A wrapped line (or a nested bullet) belongs to the bullet above it.
      const last = group.items.length - 1;
      const nested = /^\s{2,}[-*]\s/.test(raw);
      group.items[last] += nested ? `\n${raw.replace(/^\s{2}/, '')}` : ` ${line.trim()}`;
    }
  }
  closeEntry();

  return entries
    .map((e) => ({ ...e, groups: e.groups.filter((g) => g.items.length > 0) }))
    .filter((e) => !e.unreleased || e.groups.length > 0 || e.intro);
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function resolveHref(href: string, ref: string | null): string | null {
  if (/^https?:\/\//i.test(href)) return href;
  if (href.startsWith('#')) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return null; // javascript:, data:, mailto: …
  return repoFile(href, ref);
}

function renderer(ref: string | null) {
  return new Marked({
    gfm: true,
    renderer: {
      html: ({ text }: Tokens.HTML | Tokens.Tag) => escapeHtml(text),
      link({ href, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        const url = resolveHref(href, ref);
        return url ? `<a href="${escapeHtml(url)}" rel="noopener">${inner}</a>` : inner;
      },
    },
  });
}

/**
 * One changelog bullet as HTML. Links relative to the app repository open on GitHub at `ref` (the release tag,
 * or main for unreleased work); raw HTML is shown as text.
 */
export function renderItem(markdown: string, ref: string | null): string {
  const md = renderer(ref);
  const multiline = markdown.includes('\n');
  return (multiline ? (md.parse(markdown) as string) : (md.parseInline(markdown) as string)).trim();
}

/** When CHANGELOG.md cannot be read: rebuild entries from the "## Changes" part of each GitHub release body. */
export function changelogFromReleases(releases: { tag: string; date: string; body: string }[]): ChangelogEntry[] {
  const markdown = releases
    .map((r) => {
      const changes = r.body.split(/^## Changes\s*$/m)[1] ?? '';
      const version = r.tag.replace(/^v/, '');
      return `## [${version}] - ${r.date.slice(0, 10)}\n\n${changes.replace(/^####\s/gm, '### ')}`;
    })
    .join('\n\n');
  return parseChangelog(markdown);
}

const SUMMARY_MAX = 140;

/**
 * The short version of one changelog bullet, for the site: the bold lead sentence when the bullet has one,
 * otherwise its first sentence. Links shrink to their text, the result is one line of at most 140 characters
 * (cut at a word boundary, never inside a code span), without a closing full stop. The full text stays on GitHub.
 */
export function summarizeItem(markdown: string): string {
  const plain = markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  let text = /^\*\*(.+?)\*\*/.exec(plain)?.[1] ?? '';
  if (!text) {
    text = plain.replace(/\*\*/g, '');
    const sentence = /^(.+?[.!?])(?:\s|$)/.exec(text)?.[1];
    if (sentence) text = sentence;
  }
  text = text.replace(/[.:;,\s]+$/, '');

  if (text.length > SUMMARY_MAX) {
    let cut = text.slice(0, SUMMARY_MAX);
    cut = cut.slice(0, Math.max(cut.lastIndexOf(' '), 1));
    if ((cut.match(/`/g) ?? []).length % 2 === 1) cut = cut.slice(0, cut.lastIndexOf('`'));
    text = `${cut.replace(/[\s.,;:]+$/, '')}…`;
  }
  return text;
}
