import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/*
 * The eye button and the "what will be sent" dialog must read as part of the
 * menu and the settings rail: a quiet muted eye that lights up on hover, and
 * a dialog on the Telegram palette that follows the host theme.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appCss = readFileSync(join(root, 'src/styles/app.css'), 'utf8');

test('a previewable menu row reserves a trailing slot for the eye', () => {
  // The eye and the digit keycap share one trailing cluster, so the base row
  // reserves an auto-width third column instead of a second previewable grid.
  const rule = appCss.match(/\.sst-menu__item\s*\{([^}]*)\}/);
  assert.ok(rule, 'the menu row grid exists');
  assert.match(rule[1], /18px minmax\(0, 1fr\) auto/,
    'the row has a trailing slot for the keycap and the eye');
  const trailing = appCss.match(/\.sst-menu__trailing\s*\{([^}]*)\}/);
  assert.ok(trailing, 'the trailing cluster exists');
  assert.match(trailing[1], /grid-column:\s*3/,
    'the eye gets that trailing slot');
});

test('the eye appears only while its row is active', () => {
  const eye = appCss.match(/\.sst-menu__preview\s*\{([^}]*)\}/);
  assert.ok(eye, 'the eye rule exists');
  assert.match(eye[1], /color:\s*var\(--sst-text-muted\)/, 'the eye rests muted');
  assert.match(eye[1], /visibility:\s*hidden/, 'the eye is gone while the row is idle');
  assert.match(eye[1], /opacity:\s*0/, 'and fully transparent, not a faded ghost');
  assert.match(eye[1], /width:\s*26px/);
  assert.match(eye[1], /height:\s*26px/);
  assert.match(eye[1], /border-radius:\s*7px/);

  assert.match(
    appCss,
    /\.sst-menu__item:hover \.sst-menu__preview,[\s\S]{0,300}\.sst-menu__preview:focus-visible\s*\{[^}]*visibility:\s*visible/,
    'hovering or focusing the row reveals the eye',
  );
  assert.match(
    appCss,
    /\.sst-menu__item:hover \.sst-menu__preview,[\s\S]{0,300}\.sst-menu__preview:focus-visible\s*\{[^}]*opacity:\s*1/,
    'and it appears at full strength',
  );
  assert.match(
    appCss,
    /\.sst-menu__preview:hover\s*\{[^}]*color:\s*var\(--sst-brand\)/,
    'hovering the eye itself uses the brand colour',
  );
  assert.match(
    appCss,
    /\.sst-menu__preview:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--sst-brand\)/,
    'the eye has a visible focus ring',
  );
});

test('the share preview dialog uses the Telegram chat palette', () => {
  const root_ = appCss.match(/\.sst-shareview\s*\{([^}]*)\}/);
  assert.ok(root_, 'the overlay rule exists');
  assert.match(root_[1], /--sst-chat-bg:\s*#e6ebee/, 'the light chat background');
  assert.match(root_[1], /--sst-bubble-out:\s*#eeffde/, 'the outgoing bubble colour');

  const dark = appCss.match(/\.sst-shareview\.sst-theme-dark\s*\{([^}]*)\}/);
  assert.ok(dark, 'the dark palette is defined');
  assert.match(dark[1], /--sst-chat-bg:\s*#0e1621/);
  assert.match(dark[1], /--sst-bubble-out:\s*#2b5278/);
});

test('the dialog is centred, capped and scrolls its own body', () => {
  assert.match(appCss, /\.sst-shareview\s*\{[^}]*position:\s*fixed/);
  assert.match(appCss, /\.sst-shareview\s*\{[^}]*display:\s*flex/);
  assert.match(appCss, /\.sst-shareview__dialog\s*\{[^}]*width:\s*min\(460px, 100%\)/);
  assert.match(appCss, /\.sst-shareview__dialog\s*\{[^}]*max-height:\s*calc\(100vh - 48px\)/);
  assert.match(appCss, /\.sst-shareview__dialog\s*\{[^}]*overflow:\s*auto/);
});

test('the link card and the pending image have their own treatment', () => {
  assert.match(appCss, /\.sst-shareview__card-body\s*\{[^}]*border-inline-start:\s*3px solid var\(--sst-brand\)/,
    'the link card carries the brand stripe');
  assert.match(appCss, /\.sst-shareview__card-url\s*\{[^}]*overflow-wrap:\s*anywhere/,
    'a long URL wraps inside the card');
  assert.match(appCss, /\.sst-shareview__spinner\s*\{[^}]*animation:\s*sst-shareview-spin/,
    'the pending image spins');
  assert.match(appCss, /@keyframes sst-shareview-spin/, 'the spin keyframes exist');
  assert.match(appCss, /\.sst-shareview__image\s*\{[^}]*max-height:/,
    'a tall capture is capped');
  assert.match(appCss, /\.sst-shareview__error\s*\{[^}]*align-items:\s*center/,
    'a failed capture is explained in place');
});

test('the footer pairs a quiet Done with a primary Send', () => {
  assert.match(appCss, /\.sst-shareview__actions\s*\{[^}]*display:\s*flex/,
    'the footer actions share a row');
  const send = appCss.match(/\.sst-shareview__send\s*\{([^}]*)\}/);
  assert.ok(send, 'the Send button has its own rule');
  assert.match(send[1], /background:\s*var\(--sst-brand\)/, 'Send is the primary action');
  assert.match(send[1], /cursor:\s*pointer/);
  assert.match(
    appCss,
    /\.sst-shareview__done--quiet\s*\{[^}]*background:\s*transparent/,
    'Done steps back to a secondary button',
  );
  assert.match(
    appCss,
    /\.sst-shareview__send:focus-visible/,
    'Send keeps a visible focus ring',
  );
});

test('the dialog respects reduced motion', () => {
  assert.match(appCss, /prefers-reduced-motion:[\s\S]{0,400}sst-shareview__spinner/,
    'the spinner calms down instead of spinning fast');
});
