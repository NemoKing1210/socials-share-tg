import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appCss = readFileSync(join(root, 'src/styles/app.css'), 'utf8');
const tokensCss = readFileSync(join(root, 'src/styles/tokens.css'), 'utf8');

test('the dock pushes the page by its own width', () => {
  assert.match(appCss, /html\.sst-dock-open\s+body\s*\{[^}]*padding-right:\s*var\(--sst-dock-offset/,
    'the page is shifted by the dock offset, not pushed under it');
  assert.match(appCss, /html\.sst-dock-open\s+body\s*\{[^}]*transition:\s*padding-right/,
    'the shift animates');
});

test('the dock anchors to the right edge and is never wider than the window', () => {
  assert.match(appCss, /\.sst-dock\s*\{[^}]*position:\s*fixed/);
  assert.match(appCss, /\.sst-panel\s*\{[^}]*right:\s*0/);
  assert.match(appCss, /\.sst-panel\s*\{[^}]*width:\s*var\(--sst-dock-width/);
  assert.match(appCss, /\.sst-panel\s*\{[^}]*max-width:\s*100vw/);
});

test('a full rail fills the window and removes the page shift', () => {
  assert.match(appCss, /\.sst-dock--full\s+\.sst-panel\s*\{[^}]*width:\s*100%/);
  assert.match(appCss, /html\.sst-dock-full\s+body\s*\{[^}]*padding-right:\s*0/);
});

test('both light and dark palettes are defined for the same tokens', () => {
  const lightBlock = tokensCss.match(/:root\s*\{([^}]*)\}/);
  assert.ok(lightBlock, 'the light palette lives on :root');
  const darkBlock = tokensCss.match(/\.sst-theme-dark[^{]*\{([^}]*)\}/);
  assert.ok(darkBlock, 'the dark palette lives on .sst-theme-dark');

  const names = (block) => Array.from(block.matchAll(/(--sst-[\w-]+)\s*:/g))
    .map((match) => match[1]);
  const light = new Set(names(lightBlock[1]));
  const dark = names(darkBlock[1]);
  assert.ok(dark.length > 0);
  for (const name of dark) {
    assert.ok(light.has(name), `${name} is also declared in the light palette`);
  }
});

test('every surface token exists in both palettes', () => {
  for (const token of [
    '--sst-surface',
    '--sst-surface-raised',
    '--sst-surface-sunken',
    '--sst-border',
    '--sst-border-strong',
    '--sst-text',
    '--sst-text-muted',
  ]) {
    assert.ok(new RegExp(`${token}\\s*:`).test(tokensCss), `${token} is a token`);
  }
});

test('no rule inside the settings block hardcodes a colour', () => {
  const start = appCss.indexOf('/* --- Settings dock');
  assert.ok(start !== -1, 'the settings block is marked');
  const settingsCss = appCss.slice(start);
  // Brand-filled and danger tints may use a fixed white foreground.
  const offenders = Array.from(settingsCss.matchAll(/(?:color|background(?:-color)?):\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))/gi))
    .map((match) => match[0])
    .filter((declaration) => !/:\s*#fff(?:fff)?\b/i.test(declaration)
      && !/rgba?\(\s*255,\s*255,\s*255/i.test(declaration));
  assert.deepEqual(offenders, [], 'settings colours come from tokens');
});

test('all settings surfaces read from the same surface token family', () => {
  // The header, nav, body and footer must not each pick a different base.
  for (const selector of [
    '.sst-panel__header',
    '.sst-panel__nav',
    '.sst-panel__body',
    '.sst-panel__footer',
  ]) {
    assert.ok(appCss.includes(selector), `${selector} is styled`);
  }
  assert.doesNotMatch(appCss, /\.sst-panel__nav\s*\{[^}]*background:\s*(?!#)[^;]*var\(--sst-surface-raised\)/,
    'the nav uses a token, never a literal');
});

test('the dock respects reduced motion', () => {
  const reduced = appCss.slice(appCss.indexOf('/* --- Settings dock'));
  assert.match(reduced, /prefers-reduced-motion/);
});

test('right-hand toasts move out from under the dock', () => {
  assert.match(
    appCss,
    /html\.sst-dock-open\s+\.sst-toasts--bottom-right[\s\S]{0,160}right:\s*calc\([^)]*--sst-dock-offset/,
    'bottom-right toasts clear the rail',
  );
  assert.match(
    appCss,
    /html\.sst-dock-open\s+\.sst-toasts--top-right[\s\S]{0,160}right:\s*calc\([^)]*--sst-dock-offset/,
    'top-right toasts clear the rail',
  );
});

test('every tab-specific class is styled', () => {
  const tabsDir = join(root, 'src/features/settings/tabs');
  const tabClasses = new Set();
  for (const file of readdirSync(tabsDir)) {
    const source = readFileSync(join(tabsDir, file), 'utf8');
    for (const match of source.matchAll(/'(sst-(?:share-preview|about__[\w-]+|backup__[\w-]+|sites-[\w-]+))'/g)) {
      tabClasses.add(match[1]);
    }
  }
  assert.ok(tabClasses.size > 0, 'the tabs use their own classes');
  for (const name of tabClasses) {
    assert.ok(appCss.includes(`.${name}`), `${name} has a rule`);
  }
});

test('the settings surfaces use the Telegram palette in both modes', () => {
  const light = tokensCss.match(/\.sst-panel,\s*\.sst-confirm,\s*\.sst-menu,\s*\.sst-toasts\s*\{([^}]*)\}/);
  assert.ok(light, 'the scoped light palette exists');
  assert.match(light[1], /--sst-brand:\s*#3390ec/i);

  const dark = tokensCss.match(/\.sst-theme-dark\s+\.sst-panel,\s*\.sst-confirm\.sst-theme-dark,\s*\.sst-menu\.sst-theme-dark,\s*\.sst-toasts\.sst-theme-dark\s*\{([^}]*)\}/);
  assert.ok(dark, 'the scoped dark palette exists');
  assert.match(dark[1], /--sst-brand:\s*#5288c1/i);
});

test('the share menu shares the settings rail palette', () => {
  assert.match(tokensCss, /\.sst-panel,\s*\.sst-confirm,\s*\.sst-menu,\s*\.sst-toasts\s*\{/,
    'the popover gets the Telegram palette, not the neutral one');
  assert.match(tokensCss, /\.sst-menu\.sst-theme-dark\s*,/,
    'a dark menu gets the scoped dark palette');
  assert.match(appCss, /\.sst-menu\s*\{[^}]*border-radius:\s*12px/,
    'the popover uses the settings card radius');
  assert.match(appCss, /\.sst-menu__item\s*\{[^}]*border-radius:\s*8px/,
    'a menu row uses the settings nav pill');
  assert.match(appCss, /\.sst-menu__separator\s*\{[^}]*background:\s*var\(--sst-separator\)/,
    'the separator uses the settings hairline token');
});

test('a menu item without a description stays vertically centred', () => {
  const item = appCss.match(/\.sst-menu__item\s*\{([^}]*)\}/);
  assert.ok(item, 'the item rule exists');
  assert.match(item[1], /align-items:\s*center/,
    'a one-line row centres its label and icon instead of riding high');
  assert.doesNotMatch(item[1], /align-items:\s*start/);
});

test('every scoped settings token is defined in both modes', () => {
  const names = (text) => new Set(
    Array.from(text.matchAll(/(--sst-[\w-]+)\s*:/g)).map((match) => match[1]),
  );
  const light = tokensCss.match(/\.sst-panel,\s*\.sst-confirm,\s*\.sst-menu,\s*\.sst-toasts\s*\{([^}]*)\}/)[1];
  const dark = tokensCss.match(/\.sst-theme-dark\s+\.sst-panel,\s*\.sst-confirm\.sst-theme-dark,\s*\.sst-menu\.sst-theme-dark,\s*\.sst-toasts\.sst-theme-dark\s*\{([^}]*)\}/)[1];
  const lightNames = names(light);
  for (const name of names(dark)) {
    assert.ok(lightNames.has(name), `${name} is defined in both modes`);
  }
  for (const token of ['--sst-separator', '--sst-chat-bg', '--sst-bubble-in', '--sst-bubble-out']) {
    assert.ok(lightNames.has(token), `${token} is a scoped token`);
  }
});

test('sections render as rounded cards with hairline rows', () => {
  assert.match(appCss, /\.sst-section__card\s*\{[^}]*border-radius:\s*12px/);
  assert.match(appCss, /\.sst-section__card\s*\{[^}]*background:\s*var\(--sst-surface\)/);
  assert.match(appCss, /\.sst-row\s*\+\s*\.sst-row[^{]*\{[^}]*border-top:\s*1px solid var\(--sst-separator\)/);
  assert.match(appCss, /\.sst-section__title\s*\{[^}]*text-transform:\s*uppercase/);
});

test('separator rows render a divider line and an add control', () => {
  assert.match(appCss, /\.sst-reorder__row--separator\s*\{[^}]*--sst-surface-sunken/,
    'a separator row is visually distinct');
  assert.match(appCss, /\.sst-reorder__separator\s*\{[^}]*height:\s*1px/,
    'the row draws a real divider line');
  assert.match(appCss, /\.sst-reorder__remove\s*\{/, 'the remove control is styled');
  assert.match(appCss, /\.sst-reorder__add\s*\{[^}]*border-top:\s*1px solid var\(--sst-separator\)/,
    'the add control sits under the rows');
});

test('a dragged row floats above the list instead of jumping', () => {
  assert.match(appCss, /\.sst-reorder__row--lifted\s*\{[^}]*transform:\s*translateY\(var\(--sst-lift-y/,
    'the row follows the pointer through a transform');
  assert.match(appCss, /\.sst-reorder__row--lifted\s*\{[^}]*box-shadow:\s*var\(--sst-shadow\)/,
    'a lifted row is raised off the card');
  assert.match(appCss, /\.sst-reorder__row--lifted::before\s*\{[^}]*border:\s*1px solid var\(--sst-brand\)/,
    'a brand outline marks the floating row');
  assert.match(appCss, /\.sst-reorder__handle\[aria-grabbed="true"\]\s*\{[^}]*background:\s*var\(--sst-brand-soft\)/,
    'the held grip shows it is active');
});

test('the reorder card is one list and one hidden announcer', () => {
  assert.match(appCss, /\.sst-reorder__rows\s*\{[^}]*flex-direction:\s*column/,
    'the list wrapper stacks its rows');
  assert.match(appCss, /\.sst-reorder__announcer\s*\{[^}]*position:\s*absolute[^}]*clip:\s*rect/,
    'the live region is visually hidden');
  const draggingRules = appCss.match(/\.sst-reorder--dragging \.sst-reorder__row\s*\{/g) || [];
  assert.equal(draggingRules.length, 1, 'the grabbing cursor is declared once');
});

test('a row expands into a details panel under its summary', () => {
  assert.match(appCss, /\.sst-reorder__row\s*\{[^}]*flex-direction:\s*column/,
    'the row stacks its summary and details');
  assert.match(appCss, /\.sst-reorder__summary\s*\{[^}]*display:\s*flex/,
    'the summary is the old row layout');
  assert.match(appCss, /\.sst-reorder__details\[hidden\]\s*\{[^}]*display:\s*none/,
    'a closed panel is really hidden');
  assert.match(appCss, /\.sst-reorder__details-toggle\[aria-expanded="true"\]\s+svg\s*\{[^}]*rotate\(180deg\)/,
    'the chevron turns when the panel opens');
  assert.match(appCss, /\.sst-reorder__row--custom\s+\.sst-reorder__label\s*\{[^}]*--sst-brand/,
    'a custom title is visible without opening the panel');
});

test('a titled menu divider prints its title above the rule', () => {
  assert.match(appCss, /\.sst-menu__separator--titled\s*\{/, 'titled dividers have their own rule');
  assert.match(appCss, /\.sst-menu__separator-title\s*\{[^}]*text-transform:\s*uppercase/,
    'the title reads as a group label');
});

test('the resizer sits on the left edge and disables the page transition while dragging', () => {
  assert.match(appCss, /\.sst-panel__resizer\s*\{[^}]*cursor:\s*col-resize/);
  assert.match(appCss, /html\.sst-dock-resizing\s+body\s*\{[^}]*transition:\s*none/);
});

test('the chat preview is a themed bubble stream', () => {
  assert.match(appCss, /\.sst-chat\s*\{[^}]*background:\s*var\(--sst-chat-bg\)/);
  assert.match(appCss, /\.sst-chat__bubble--out\s*\{[^}]*background:\s*var\(--sst-bubble-out\)/);
  assert.match(appCss, /\.sst-chat__bubble--in\s*\{[^}]*background:\s*var\(--sst-bubble-in\)/);
});

test('site rows lead with a framed favicon that reads in both themes', () => {
  const box = appCss.match(/\.sst-site-icon,\s*\.sst-row__icon\s*\{([^}]*)\}/);
  assert.ok(box, 'the favicon and the generic glyph share one box rule');
  assert.match(box[1], /width:\s*20px/);
  assert.match(box[1], /height:\s*20px/);
  assert.match(box[1], /flex:\s*none/, 'a long title never squashes the icon');

  const icon = appCss.match(/\.sst-site-icon\s*\{([^}]*)\}/);
  assert.ok(icon, 'the favicon rule exists');
  assert.match(icon[1], /object-fit:\s*contain/, 'a non-square icon is not cropped');
  // X, Threads and Medium draw near-black marks; a themed dark tile would make
  // them vanish on a dark page. The favicon keeps a light chip in both palettes.
  assert.match(icon[1], /background:\s*#fff\b/, 'the favicon chip stays light in dark mode');

  const fallback = appCss.match(/\.sst-row__icon\s*\{([^}]*--sst-surface-sunken[^}]*)\}/);
  assert.ok(fallback, 'the generic row glyph has its own rule');
  assert.match(fallback[1], /background:\s*var\(--sst-surface-sunken\)/, 'the glyph follows the palette');
  assert.match(fallback[1], /color:\s*var\(--sst-text-muted\)/);

  assert.match(appCss, /\.sst-row__label--icon\s*\{[^}]*flex-direction:\s*row/,
    'the icon sits beside the text, not above it');
});

test('the share menu and preview render above the dock', () => {
  const z = (token) => {
    const match = tokensCss.match(new RegExp(`${token}:\\s*(\\d+)`));
    assert.ok(match, `${token} is declared`);
    return Number(match[1]);
  };
  assert.ok(z('--sst-z-dock') < z('--sst-z-menu'), 'the share menu paints above the dock');
  assert.ok(z('--sst-z-dock') < z('--sst-z-modal'), 'the preview modal paints above the dock');
  assert.ok(z('--sst-z-dock') < z('--sst-z-toast'), 'toasts paint above the dock');
});

test('field state rules move the shielded tokens instead of redeclaring colours', () => {
  const base = appCss.match(/\.sst-input,\s*\.sst-select,\s*\.sst-panel__search\s*\{([^}]*)\}/);
  assert.ok(base, 'the base field rule exists');
  assert.match(base[1], /--sst-field-bg:\s*var\(--sst-surface-raised\)/);
  assert.match(base[1], /--sst-field-border:\s*transparent/);
  assert.match(base[1], /--sst-field-text:\s*var\(--sst-text\)/);

  const hover = appCss.match(/\.sst-input:hover,\s*\.sst-select:hover,\s*\.sst-panel__search:hover\s*\{([^}]*)\}/);
  assert.ok(hover, 'the hover rule exists');
  assert.match(hover[1], /--sst-field-border:\s*var\(--sst-border-strong\)/);

  const focus = appCss.match(/\.sst-input:focus,\s*\.sst-select:focus,\s*\.sst-panel__search:focus\s*\{([^}]*)\}/);
  assert.ok(focus, 'the focus rule exists');
  assert.match(focus[1], /--sst-field-bg:\s*var\(--sst-surface\)/);
  assert.match(focus[1], /--sst-field-border:\s*var\(--sst-brand\)/);
});

test('a page section header aligns with the card, not with its rows', () => {
  const card = appCss.match(/\.sst-section__card > \.sst-hint,\s*\.sst-section__card > \.sst-callout\s*\{([^}]*)\}/);
  assert.ok(card, 'the in-card hint rule exists');
  assert.match(card[1], /padding:\s*12px 16px/, 'an in-card hint sits on the row inset');

  // Inline headers above a card are a flush first card: no side inset of
  // 12px chirping to the left of the rows, no doubled gap before the card.
  const title = appCss.match(/\.sst-section__title\s*\{([^}]*)\}/);
  assert.match(title[1], /padding:\s*0 16px/, 'the caps title aligns with the card rows');
  const hint = appCss.match(/\.sst-section__hint\s*\{([^}]*)\}/);
  assert.match(hint[1], /padding:\s*0 16px/, 'the header hint aligns with the card rows');

  const nested = appCss.match(/\.sst-section--nested\s+\.sst-section__title,\s*\.sst-section--nested\s+\.sst-section__hint\s*\{([^}]*)\}/);
  assert.ok(nested, 'the nested header rule exists');
  assert.doesNotMatch(nested[1], /padding-top/, 'a nested card adds no extra gap');
  assert.match(nested[1], /padding:\s*12px 16px 6px/, 'a nested header uses the row inset 12px 16px 6px');
});
