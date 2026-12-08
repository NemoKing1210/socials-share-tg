import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appCss = readFileSync(join(root, 'src/styles/app.css'), 'utf8');
const tokensCss = readFileSync(join(root, 'src/styles/tokens.css'), 'utf8');

const toastBlock = () => {
  const start = appCss.indexOf('/* --- Toasts');
  const end = appCss.indexOf('/* --- Share menu');
  assert.ok(start !== -1 && end > start, 'the toast block is marked');
  return appCss.slice(start, end);
};

test('the toast card borrows the settings rail palette and radius', () => {
  assert.match(tokensCss, /\.sst-panel,\s*\.sst-confirm,\s*\.sst-menu,\s*\.sst-toasts\s*\{/,
    'the container gets the Telegram palette');
  assert.match(tokensCss, /\.sst-toasts\.sst-theme-dark\s*\{/,
    'a dark page gets the scoped dark palette');
  assert.match(toastBlock(), /\.sst-toast\s*\{[^}]*border-radius:\s*12px/,
    'the card uses the settings card radius');
  assert.match(toastBlock(), /\.sst-toast\s*\{[^}]*background:\s*var\(--sst-surface\)/,
    'the card sits on the shared surface');
  assert.match(toastBlock(), /\.sst-toast\s*\{[^}]*font-size:\s*14px/,
    'the card uses the settings type scale');
});

test('the type chip carries the accent in a tinted square', () => {
  const chip = toastBlock().match(/\.sst-toast__icon\s*\{([^}]*)\}/);
  assert.ok(chip, 'the chip rule exists');
  assert.match(chip[1], /width:\s*34px/);
  assert.match(chip[1], /height:\s*34px/);
  assert.match(chip[1], /background:\s*var\(--sst-toast-tint\)/);
  assert.match(chip[1], /color:\s*var\(--sst-toast-accent\)/);
  assert.match(toastBlock(), /--sst-toast-tint:\s*color-mix\(in srgb, var\(--sst-toast-accent\)/,
    'the tint is derived from the type accent, not hardcoded');
});

test('actions are compact settings-style pills with optional glyphs', () => {
  const action = toastBlock().match(/\.sst-toast__action\s*\{([^}]*)\}/);
  assert.ok(action, 'the action rule exists');
  assert.match(action[1], /min-height:\s*28px/);
  assert.match(action[1], /border-radius:\s*8px/);
  assert.match(action[1], /font-size:\s*12\.5px/);
  assert.match(action[1], /gap:\s*6px/, 'a glyph sits on the same 6 px gap as the settings pills');
  assert.match(toastBlock(), /\.sst-toast__action-icon svg\s*\{[^}]*width:\s*13px/,
    'the action glyph is sized to the small pill');
  assert.match(toastBlock(), /\.sst-toast__action--primary\s*\{[^}]*background:\s*var\(--sst-brand\)/);
  assert.match(toastBlock(), /\.sst-toast__action--ghost\s*\{[^}]*background:\s*var\(--sst-surface-raised\)/);
  assert.match(toastBlock(), /\.sst-toast__action:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--sst-brand\)/,
    'a keyboard user can see the focused action');
});

test('the progress line uses the type accent and pauses on hover', () => {
  assert.match(toastBlock(), /\.sst-toast__progress\s*\{[^}]*height:\s*2px/);
  assert.match(toastBlock(), /\.sst-toast__progress > span\s*\{[^}]*background:\s*var\(--sst-toast-accent\)/);
  assert.match(toastBlock(), /\.sst-toast:hover \.sst-toast__progress > span\s*\{[^}]*animation-play-state:\s*paused/);
});

test('top stacks slide down and bottom stacks slide up', () => {
  assert.match(toastBlock(), /@keyframes sst-toast-in\s*\{[^}]*translateY\(10px\)/);
  assert.match(toastBlock(), /@keyframes sst-toast-in-top\s*\{[^}]*translateY\(-10px\)/);
  assert.match(toastBlock(), /\.sst-toasts--top-right \.sst-toast,\s*\.sst-toasts--top-left \.sst-toast\s*\{[^}]*animation-name:\s*sst-toast-in-top/);
});

test('the toast block respects reduced motion', () => {
  assert.match(toastBlock(), /prefers-reduced-motion:\s*reduce[\s\S]*\.sst-toast\s*\{\s*animation:\s*none/);
});
