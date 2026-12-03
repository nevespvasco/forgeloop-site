import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseChangelog, renderItem, changelogFromReleases, summarizeItem } from './changelog.ts';

const real = readFileSync(new URL('./fixtures/CHANGELOG.md', import.meta.url), 'utf8');

test('lists every version newest first, with its date', () => {
  const entries = parseChangelog(real);
  assert.deepEqual(
    entries.map((e) => [e.version, e.date]),
    [
      ['0.6.0', '2026-12-03'],
      ['0.5.0', '2026-12-03'],
      ['0.4.0', '2026-12-03'],
      ['0.3.0', '2026-12-03'],
      ['0.2.0', '2026-12-03'],
      ['0.1.0', '2026-12-03'],
    ],
  );
});

test('groups each version into its Added / Changed / Security sections, one item per bullet', () => {
  const v060 = parseChangelog(real)[0]!;
  assert.deepEqual(
    v060.groups.map((g) => [g.kind, g.items.length]),
    [
      ['Added', 5],
      ['Changed', 1],
      ['Security', 1],
    ],
  );
  assert.match(v060.groups[0]!.items[0]!, /^\*\*A factory can open a pull request\.\*\*/);
  // Wrapped continuation lines stay in their bullet.
  assert.match(v060.groups[0]!.items[0]!, /Pull requests: write/);
});

test('keeps the note after the date and the intro text of a version', () => {
  const md = `## [0.1.0] - 2026-12-03 (internal, never published)\n\nFirst cut.\n\n### Added\n- One\n`;
  const [v] = parseChangelog(md);
  assert.equal(v!.note, 'internal, never published');
  assert.equal(v!.intro, 'First cut.');
  assert.deepEqual(v!.groups, [{ kind: 'Added', items: ['One'] }]);
});

test('an Unreleased section with content comes first, without a date', () => {
  const md = `## [Unreleased]\n\n### Fixed\n- Soon\n\n## [1.0.0] - 2027-01-01\n\n### Added\n- Done\n`;
  const entries = parseChangelog(md);
  assert.deepEqual(
    entries.map((e) => [e.version, e.date, e.unreleased]),
    [
      ['Unreleased', null, true],
      ['1.0.0', '2027-01-01', false],
    ],
  );
});

test('renders an item to HTML with repository links pinned to that version', () => {
  const html = renderItem('**Bold** and [ADR-0033](docs/adr/0033-x.md) and `code`.', 'v0.6.0');
  assert.equal(
    html,
    '<strong>Bold</strong> and <a href="https://github.com/nevespvasco/forgeloop/blob/v0.6.0/docs/adr/0033-x.md" rel="noopener">ADR-0033</a> and <code>code</code>.',
  );
});

test('keeps absolute links and in-repo issue links, and sends unreleased links to main', () => {
  assert.equal(
    renderItem('[#47](https://github.com/nevespvasco/forgeloop/issues/47)', null),
    '<a href="https://github.com/nevespvasco/forgeloop/issues/47" rel="noopener">#47</a>',
  );
  assert.equal(
    renderItem('[guide](README.md#install)', null),
    '<a href="https://github.com/nevespvasco/forgeloop/blob/main/README.md#install" rel="noopener">guide</a>',
  );
});

test('escapes raw HTML and drops script links', () => {
  assert.equal(renderItem('a <img src=x onerror=alert(1)> b', null), 'a &lt;img src=x onerror=alert(1)&gt; b');
  assert.equal(renderItem('[x](javascript:alert(1))', null), 'x');
});

test('falls back to the notes inside GitHub release bodies', () => {
  const body = [
    '## Downloads',
    '',
    '| Format | File |',
    '|---|---|',
    '',
    '## Changes',
    '',
    '#### Added',
    '- **Pull request step.** Opens a draft.',
    '',
    '#### Fixed',
    '- A bug',
  ].join('\n');
  const entries = changelogFromReleases([{ tag: 'v0.6.0', date: '2026-12-03T20:56:33Z', body }]);
  assert.deepEqual(entries, [
    {
      version: '0.6.0',
      date: '2026-12-03',
      unreleased: false,
      note: null,
      intro: '',
      groups: [
        { kind: 'Added', items: ['**Pull request step.** Opens a draft.'] },
        { kind: 'Fixed', items: ['A bug'] },
      ],
    },
  ]);
});

test('a short item is the bold lead sentence, without its closing full stop', () => {
  assert.equal(
    summarizeItem('**A factory can open a pull request.** The new **Pull request** step commits what the run changed.'),
    'A factory can open a pull request',
  );
  assert.equal(summarizeItem('**Model strategy** ([#47](https://x/47), [ADR](docs/a.md)): a provider per step kind.'), 'Model strategy');
});

test('without a bold lead, a short item is the first sentence, links reduced to their text', () => {
  assert.equal(
    summarizeItem('Long helper text on the Skills and Models screens is now one line plus an info tooltip. More detail follows.'),
    'Long helper text on the Skills and Models screens is now one line plus an info tooltip',
  );
  assert.equal(summarizeItem('See [ADR-0026](docs/adr/0026.md) for the rename.'), 'See ADR-0026 for the rename');
});

test('a long sentence is cut at a word boundary and never inside a code span', () => {
  const long = `Settings, providers, finished-run spend and executable lookups are cached instead of being read again on every call, and \`one model step keeps at most\` 2,000,000 characters of output.`;
  const short = summarizeItem(long);
  assert.ok(short.length <= 141, short);
  assert.ok(short.endsWith('…'), short);
  assert.equal((short.match(/`/g) ?? []).length % 2, 0, short);
});

test('every bullet of the real changelog gets a non-empty one-line summary', () => {
  for (const entry of parseChangelog(real)) {
    for (const group of entry.groups) {
      for (const item of group.items) {
        const s = summarizeItem(item);
        assert.ok(s.length > 0 && s.length <= 141 && !s.includes('\n'), `${entry.version}: ${s}`);
      }
    }
  }
});
