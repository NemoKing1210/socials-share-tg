import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { ACTION_ICONS } from '../src/ui/icons.js';

/*
 * The settings glyph once was a circle with eight radial rays, which reads as a
 * brightness/sun icon rather than a cog. A cog is a closed toothed outline
 * around a hub, so these assertions pin that shape: the outline is one closed
 * path with many corners, and the hub is a circle.
 */
test('the settings glyph is a cog, not a sun', () => {
  const { cleanup } = installDom('');
  try {
    const icon = ACTION_ICONS.settings();
    assert.equal(icon.tagName.toLowerCase(), 'svg');

    const paths = Array.from(icon.querySelectorAll('path'));
    assert.equal(paths.length, 1, 'the toothed ring is one outline');
    const d = paths[0].getAttribute('d');
    assert.match(d, /Z\s*$/, 'the outline is a closed path, unlike sun rays');
    assert.ok(
      (d.match(/L/g) || []).length >= 16,
      'the outline has enough corners for teeth on both sides',
    );

    const hubs = Array.from(icon.querySelectorAll('circle'));
    assert.equal(hubs.length, 1, 'a single hub circle');
    assert.equal(hubs[0].getAttribute('r'), '2');
  } finally {
    cleanup();
  }
});
