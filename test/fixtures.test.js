import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFixture } from './helpers/fixtures.js';

test('loadFixture reads the fixture, honours its url and installs globals', () => {
  const { window, document, cleanup } = loadFixture('_smoke');

  assert.equal(document.getElementById('fixture-root').textContent.trim(), 'Hello fixture');
  assert.equal(window.location.href, 'https://fixture.example/post/1');
  assert.equal(globalThis.document, document);

  cleanup();
  assert.equal(typeof globalThis.document, 'undefined');
});
