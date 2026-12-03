import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickDownloads, isNewer, detectOs, type Asset } from './release.ts';

const names = [
  'Forgeloop-0.6.0-linux-amd64.deb',
  'Forgeloop-0.6.0-linux-x86_64.AppImage',
  'Forgeloop-0.6.0-mac-arm64.dmg',
  'Forgeloop-0.6.0-mac-arm64.zip',
  'Forgeloop-0.6.0-mac-x64.dmg',
  'Forgeloop-0.6.0-mac-x64.zip',
];
const assets: Asset[] = names.map((name, i) => ({ name, url: `https://x/${name}`, size: 100 + i }));

test('picks one installer per system, format and chip from the release files', () => {
  const d = pickDownloads(assets);
  assert.equal(d.linux.appimage?.name, 'Forgeloop-0.6.0-linux-x86_64.AppImage');
  assert.equal(d.linux.deb?.name, 'Forgeloop-0.6.0-linux-amd64.deb');
  assert.equal(d.mac.arm?.dmg?.name, 'Forgeloop-0.6.0-mac-arm64.dmg');
  assert.equal(d.mac.arm?.zip?.name, 'Forgeloop-0.6.0-mac-arm64.zip');
  assert.equal(d.mac.intel?.dmg?.name, 'Forgeloop-0.6.0-mac-x64.dmg');
  assert.equal(d.mac.intel?.zip?.name, 'Forgeloop-0.6.0-mac-x64.zip');
});

test('a release without some files leaves those slots empty', () => {
  const d = pickDownloads(assets.filter((a) => a.name.endsWith('.AppImage')));
  assert.equal(d.linux.deb, undefined);
  assert.equal(d.mac.arm, undefined);
  assert.equal(d.mac.intel, undefined);
});

test('compares release tags numerically', () => {
  assert.equal(isNewer('v0.6.0', 'v0.5.0'), true);
  assert.equal(isNewer('v0.10.0', 'v0.9.3'), true);
  assert.equal(isNewer('v0.6.0', 'v0.6.0'), false);
  assert.equal(isNewer('v0.5.9', '0.6.0'), false);
  assert.equal(isNewer('nonsense', 'v0.6.0'), false);
});

test('detects the visitor system from the user agent', () => {
  assert.equal(detectOs('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'), 'linux');
  assert.equal(detectOs('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15'), 'mac');
  assert.equal(detectOs('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), 'other');
  assert.equal(detectOs('Mozilla/5.0 (Linux; Android 14; Pixel 8)'), 'other');
  assert.equal(detectOs('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), 'other');
});

test('an iPad that reports a Mac user agent is not a Mac: it has a touch screen', () => {
  const ipadAsMac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
  assert.equal(detectOs(ipadAsMac, 5), 'other');
  assert.equal(detectOs(ipadAsMac, 0), 'mac');
  assert.equal(detectOs('Mozilla/5.0 (X11; Linux x86_64)', 0), 'linux');
});
