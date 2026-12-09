import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appCss = readFileSync(join(root, 'src/styles/app.css'), 'utf8');

test('menu rows reserve a trailing slot for the keycap and the preview eye', () => {
  assert.match(appCss, /\.sst-menu__item\s*\{[^}]*grid-template-columns:\s*18px minmax\(0,\s*1fr\) auto/,
    'the row has an auto trailing column');
  assert.match(appCss, /\.sst-menu__trailing\s*\{[^}]*grid-column:\s*3/, 'the cluster sits in that column');
  assert.match(appCss, /\.sst-menu__trailing\s*\{[^}]*display:\s*flex/, 'keycap and eye share one line');
});

test('a menu keycap reads as a small keyboard key', () => {
  assert.match(appCss, /\.sst-menu__key\s*\{[^}]*min-width:\s*20px/);
  assert.match(appCss, /\.sst-menu__key\s*\{[^}]*height:\s*20px/);
  assert.match(appCss, /\.sst-menu__key\s*\{[^}]*border:\s*1px solid var\(--sst-border\)/,
    'the keycap takes its outline from the palette');
  assert.match(appCss, /\.sst-menu__key\s*\{[^}]*font-variant-numeric:\s*tabular-nums/,
    'single and double digits keep the same width');
});

test('a centered menu grows from its own middle', () => {
  assert.match(appCss, /\.sst-menu--center\s*\{[^}]*transform-origin:\s*center/);
});

test('the shortcut recorder looks like an input with a reset beside it', () => {
  assert.match(appCss, /\.sst-hotkey\s*\{[^}]*display:\s*flex/);
  assert.match(appCss, /\.sst-hotkey__value\s*\{[^}]*border:\s*1px solid var\(--sst-border\)/);
  assert.match(appCss, /\.sst-hotkey__value--recording\s*\{[^}]*border-color:\s*var\(--sst-brand/,
    'a recording field is highlighted');
  assert.match(appCss, /\.sst-hotkey__reset\s*\{/, 'the reset control is styled');
});

test('the active post is marked by the scrim alone, without an outline', () => {
  assert.doesNotMatch(appCss, /\.sst-active-post/, 'the ring rules are gone');
  assert.doesNotMatch(appCss, /@keyframes sst-post-highlight/,
    'the ring pulse is gone with it');
  assert.match(appCss, /prefers-reduced-motion[\s\S]{0,240}sst-post-dim/,
    'the scrim fade is disabled when motion is reduced');
});

test('the dim layer covers the page without catching the pointer', () => {
  assert.match(appCss, /\.sst-post-dim\s*\{[^}]*position:\s*fixed/);
  assert.match(appCss, /\.sst-post-dim\s*\{[^}]*inset:\s*0/);
  assert.match(appCss, /\.sst-post-dim\s*\{[^}]*pointer-events:\s*none/,
    'the page stays clickable through the dim layer');
  assert.match(appCss, /\.sst-post-dim\s*\{[^}]*z-index:\s*calc\(var\(--sst-z-menu\) - 1\)/,
    'the layer sits under the menu but over the page');
  assert.match(appCss, /\.sst-post-dim\s*\{[^}]*background:\s*rgba\(6,\s*10,\s*16,\s*\.7[0-9]+\)/,
    'the surrounding page is dimmed strongly');
  assert.match(appCss, /\.sst-post-dim\s*\{[^}]*backdrop-filter:\s*blur\(6px\)/,
    'the surroundings get a noticeable blur');
});
