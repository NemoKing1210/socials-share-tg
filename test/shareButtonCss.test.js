import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/*
 * The monochrome button used to show a grey brand disc inside a one-pixel
 * `currentColor` ring, which read as two nested circles rather than one
 * control. These tests pin the current treatment: no border, no disc, and a
 * plane painted with the host's text colour. They also check that the copy
 * injected into open shadow roots (Reddit) matches the main stylesheet.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appCss = readFileSync(join(root, 'src/styles/app.css'), 'utf8');
const injectSource = readFileSync(
  join(root, 'src/features/shareButton/inject.js'),
  'utf8',
);

test('the monochrome button has no ring and no disc', () => {
  assert.match(
    appCss,
    /\.sst-share-btn--mono\s*\{[^}]*border:\s*0;/,
    'no border ring around the button',
  );
  assert.doesNotMatch(
    appCss,
    /\.sst-share-btn--mono svg\s*\{[^}]*grayscale/,
    'the brand mark is recoloured, not desaturated into a grey disc',
  );
  assert.match(
    appCss,
    /\.sst-share-btn--mono svg circle\s*\{[^}]*fill:\s*none/,
    'the brand disc is dropped',
  );
  assert.match(
    appCss,
    /\.sst-share-btn--mono svg path\s*\{[^}]*fill:\s*currentColor/,
    'the plane follows the host text colour',
  );
});

test('the brand button has no background of its own', () => {
  assert.match(
    appCss,
    /\.sst-share-btn\s*\{[^}]*background:\s*transparent;/,
    'the visible circle is the brand disc, not a painted button background',
  );
  assert.doesNotMatch(
    appCss,
    /\.sst-share-btn:hover\s*\{[^}]*background:/,
    'hover must not paint a background behind the disc',
  );
  assert.match(
    appCss,
    /\.sst-share-btn:hover\s*\{[^}]*opacity:/,
    'hover is expressed on the glyph instead',
  );
});

test('the shadow-root stylesheet carries the same monochrome treatment', () => {
  assert.match(
    injectSource,
    /\.sst-share-btn--mono\{color:inherit;border:0\}/,
    'no border ring inside a shadow root',
  );
  assert.match(injectSource, /\.sst-share-btn--mono svg circle\{fill:none\}/);
  assert.match(injectSource, /\.sst-share-btn--mono svg path\{fill:currentColor\}/);
  assert.match(injectSource, /background:transparent;border:0;border-radius:50%/, 'no button background');
  assert.doesNotMatch(injectSource, /background:var\(--sst-brand/);
  assert.match(injectSource, /\.sst-share-btn:hover\{opacity:/);
  assert.doesNotMatch(injectSource, /grayscale/);
});
