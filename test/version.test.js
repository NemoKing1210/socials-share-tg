import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const pkg = JSON.parse(read('package.json'));
const version = pkg.version;
const versionPattern = escape(version);

test('package.json carries a SemVer version', () => {
  assert.match(version, /^\d+\.\d+\.\d+$/);
});

test('package-lock.json records the package version', () => {
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
});

test('the version badge shows the package version in all ten READMEs', () => {
  const readmes = readdirSync(root).filter((file) => /^README(\.[A-Za-z-]+)?\.md$/.test(file));
  assert.equal(readmes.length, 10);
  for (const file of readmes) {
    assert.match(read(file), new RegExp(`version-${versionPattern}-blue`), file);
  }
});

test('the changelog has an Unreleased section and a dated heading for the version', () => {
  const changelog = read('CHANGELOG.md');
  assert.match(changelog, /^## \[Unreleased\]$/m);
  assert.match(changelog, new RegExp(`^## \\[${versionPattern}\\] — \\d{4}-\\d{2}-\\d{2}$`, 'm'));
  assert.match(changelog, new RegExp(`^\\[${versionPattern}\\]: https://`, 'm'));
});

test('the generated userscript metadata matches the package version', () => {
  for (const file of ['socials-share-tg.user.js', 'socials-share-tg.meta.js']) {
    assert.match(read(file), new RegExp(`^// @version\\s+${versionPattern}$`, 'm'), file);
  }
});
