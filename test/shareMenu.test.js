import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { openShareMenu, closeShareMenu, isShareMenuOpen } from '../src/ui/shareMenu.js';
import { t } from '../src/i18n/index.js';

function setup() {
  const env = installDom('<button id="anchor">T</button><button id="anchor2">U</button>');
  return {
    ...env,
    anchor: env.document.getElementById('anchor'),
    anchor2: env.document.getElementById('anchor2'),
  };
}

function press({ document, window }, key) {
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true }));
}

// Must stay first in this file: `watchNavigation` patches history once per
// process, so only the first test's window is wired to the watcher.
test('navigation closes an open menu and runs onClose once', () => {
  const env = setup();
  const { window, anchor, cleanup } = env;
  let closed = 0;
  try {
    openShareMenu({
      anchor,
      items: [{ id: 'a', label: 'A', onSelect() {} }],
      onClose: () => { closed += 1; },
    });
    window.history.pushState({}, '', '/next');
    if (isShareMenuOpen()) window.dispatchEvent(new window.PopStateEvent('popstate'));
    assert.equal(isShareMenuOpen(), false);
    assert.equal(closed, 1);
    assert.equal(env.document.querySelector('[role="menu"]'), null);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('renders role=menu with one menuitem per item and sets aria-expanded', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({
      anchor,
      items: [
        { id: 'a', label: 'A', onSelect() {} },
        null,
        { id: 'b', label: 'B', onSelect() {} },
      ],
    });
    const menu = document.querySelector('[role="menu"]');
    assert.equal(menu.querySelectorAll('[role="menuitem"]').length, 2);
    assert.equal(menu.querySelectorAll('[role="separator"]').length, 1);
    assert.equal(anchor.getAttribute('aria-expanded'), 'true');
    closeShareMenu();
    assert.equal(document.querySelector('[role="menu"]'), null);
    assert.equal(anchor.getAttribute('aria-expanded'), 'false');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('Escape closes and returns focus to the anchor', () => {
  const { document, anchor, window, cleanup } = setup();
  try {
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    assert.equal(isShareMenuOpen(), false);
    assert.equal(document.activeElement, anchor);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('ArrowDown/Enter selects, closes, and runs the handler', () => {
  const env = setup();
  const { document, anchor, window, cleanup } = env;
  let hit = '';
  try {
    openShareMenu({
      anchor,
      items: [
        { id: 'a', label: 'A', onSelect: () => { hit = 'a'; } },
        { id: 'b', label: 'B', onSelect: () => { hit = 'b'; } },
      ],
    });
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    assert.equal(hit, 'b');
    assert.equal(isShareMenuOpen(), false);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('theme is applied as a class so the menu follows the site, not the OS', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }], theme: 'dark' });
    assert.ok(document.querySelector('[role="menu"]').classList.contains('sst-theme-dark'));
    closeShareMenu();
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    assert.equal(document.querySelector('[role="menu"]').classList.contains('sst-theme-dark'), false);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('outside pointerdown closes; onClose runs once', () => {
  const { document, anchor, window, cleanup } = setup();
  let closed = 0;
  try {
    openShareMenu({
      anchor,
      items: [{ id: 'a', label: 'A', onSelect() {} }],
      onClose: () => { closed += 1; },
    });
    document.body.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true }));
    assert.equal(isShareMenuOpen(), false);
    assert.equal(closed, 1);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('opening a second menu closes the first and runs its onClose', () => {
  const { document, anchor, anchor2, cleanup } = setup();
  let closed = 0;
  try {
    openShareMenu({
      anchor,
      items: [{ id: 'a', label: 'A', onSelect() {} }],
      onClose: () => { closed += 1; },
    });
    openShareMenu({ anchor: anchor2, items: [{ id: 'b', label: 'B', onSelect() {} }] });
    assert.equal(closed, 1);
    assert.equal(document.querySelectorAll('[role="menu"]').length, 1);
    assert.equal(anchor.getAttribute('aria-expanded'), 'false');
    assert.equal(anchor2.getAttribute('aria-expanded'), 'true');
    closeShareMenu();
    assert.equal(closed, 1);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('Home/End jump and ArrowUp wraps at the top', () => {
  const env = setup();
  const { document, anchor, window, cleanup } = env;
  let hit = '';
  const items = [
    { id: 'a', label: 'A', onSelect: () => { hit = 'a'; } },
    { id: 'b', label: 'B', onSelect: () => { hit = 'b'; } },
    { id: 'c', label: 'C', onSelect: () => { hit = 'c'; } },
  ];
  try {
    openShareMenu({ anchor, items });
    press(env, 'End');
    press(env, 'Enter');
    assert.equal(hit, 'c');

    openShareMenu({ anchor, items });
    press(env, 'ArrowUp');
    press(env, 'Enter');
    assert.equal(hit, 'c');

    openShareMenu({ anchor, items });
    press(env, 'ArrowDown');
    press(env, 'Home');
    press(env, 'Enter');
    assert.equal(hit, 'a');
    assert.equal(isShareMenuOpen(), false);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('Tab closes without pulling focus back to the anchor', () => {
  const env = setup();
  const { document, anchor, cleanup } = env;
  try {
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    press(env, 'Tab');
    assert.equal(isShareMenuOpen(), false);
    assert.notEqual(document.activeElement, anchor);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('scroll and resize close the menu', () => {
  const env = setup();
  const { anchor, window, cleanup } = env;
  try {
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    window.dispatchEvent(new window.Event('scroll'));
    assert.equal(isShareMenuOpen(), false);

    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    window.dispatchEvent(new window.Event('resize'));
    assert.equal(isShareMenuOpen(), false);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('separators collapse between items and never lead or trail', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({
      anchor,
      items: [
        null,
        { id: 'a', label: 'A', onSelect() {} },
        null,
        { id: 'missing', onSelect() {} },
        null,
        { id: 'b', label: 'B', onSelect: 'not a function' },
        { id: 'c', label: 'C', onSelect() {} },
        null,
      ],
    });
    const menu = document.querySelector('[role="menu"]');
    const children = [...menu.children];
    assert.equal(menu.querySelectorAll('[role="menuitem"]').length, 2);
    assert.equal(menu.querySelectorAll('[role="separator"]').length, 1);
    assert.equal(children[0].getAttribute('role'), 'menuitem');
    assert.equal(children[children.length - 1].getAttribute('role'), 'menuitem');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('label and hint render as text, never as markup', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({
      anchor,
      items: [{
        id: 'a',
        label: '<b>Title</b>',
        hint: '<img src=x onerror="alert(1)">',
        onSelect() {},
      }],
    });
    const menu = document.querySelector('[role="menu"]');
    const label = menu.querySelector('.sst-menu__label');
    const hint = menu.querySelector('.sst-menu__hint');
    assert.equal(label.textContent, '<b>Title</b>');
    assert.equal(label.querySelector('b'), null);
    assert.equal(hint.textContent, '<img src=x onerror="alert(1)">');
    assert.equal(hint.querySelector('img'), null);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('a known icon is rendered, aria-hidden', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', icon: 'copy', onSelect() {} }] });
    const icon = document.querySelector('.sst-menu__icon');
    assert.equal(icon.getAttribute('aria-hidden'), 'true');
    assert.ok(icon.querySelector('svg'));
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('pointerdown inside the menu does not close it', () => {
  const { document, anchor, window, cleanup } = setup();
  try {
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    document.querySelector('.sst-menu__item')
      .dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true }));
    assert.equal(isShareMenuOpen(), true);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('clicking an item selects it and closes', () => {
  const { document, anchor, cleanup } = setup();
  let hit = '';
  try {
    openShareMenu({
      anchor,
      items: [
        { id: 'a', label: 'A', onSelect: () => { hit = 'a'; } },
        { id: 'b', label: 'B', onSelect: () => { hit = 'b'; } },
      ],
    });
    document.querySelectorAll('.sst-menu__item')[1].click();
    assert.equal(hit, 'b');
    assert.equal(isShareMenuOpen(), false);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('zero-sized anchors still position the menu safely', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    const menu = document.querySelector('[role="menu"]');
    assert.equal(menu.style.position, 'fixed');
    assert.equal(menu.style.left, '8px');
    assert.equal(menu.style.top, '4px');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('menu clamps to the viewport and flips above when there is more room', () => {
  const { document, window, anchor, cleanup } = setup();
  const proto = window.HTMLElement.prototype;
  const original = proto.getBoundingClientRect;
  const restore = () => { proto.getBoundingClientRect = original; };
  try {
    // Give the menu a measurable box; jsdom has no layout by default.
    proto.getBoundingClientRect = function measure() {
      if (this.classList && this.classList.contains('sst-menu')) {
        return {
          x: 0, y: 0, top: 0, left: 0, right: 240, bottom: 400, width: 240, height: 400,
          toJSON() {},
        };
      }
      return original.call(this);
    };

    anchor.getBoundingClientRect = () => ({
      x: window.innerWidth - 4, y: 600, top: 600, bottom: 630,
      left: window.innerWidth - 4, right: window.innerWidth, width: 4, height: 30,
      toJSON() {},
    });
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    const menu = document.querySelector('[role="menu"]');
    assert.equal(menu.style.left, `${window.innerWidth - 240 - 8}px`);
    assert.equal(menu.classList.contains('sst-menu--above'), true);
    assert.equal(menu.style.bottom, `${window.innerHeight - 600 + 4}px`);
    assert.equal(menu.style.top, '');
  } finally {
    closeShareMenu();
    restore();
    cleanup();
  }
});

test('closeShareMenu is idempotent when nothing is open', () => {
  const { document, cleanup } = setup();
  try {
    assert.doesNotThrow(() => closeShareMenu());
    assert.equal(isShareMenuOpen(), false);
    assert.equal(document.querySelector('[role="menu"]'), null);
  } finally {
    cleanup();
  }
});

test('a titled separator prints its title above the rule', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({
      anchor,
      items: [
        { id: 'a', label: 'A', onSelect() {} },
        { separator: true, label: 'More actions' },
        { id: 'b', label: 'B', onSelect() {} },
      ],
    });
    const separator = document.querySelector('[role="separator"]');
    assert.ok(separator, 'the divider exists');
    assert.equal(separator.getAttribute('aria-label'), 'More actions');
    assert.equal(
      separator.querySelector('.sst-menu__separator-title').textContent,
      'More actions',
    );
    // The title is presentation for screen readers through the label, so the
    // visual text is not announced twice.
    assert.equal(
      separator.querySelector('.sst-menu__separator-title').getAttribute('aria-hidden'),
      'true',
    );
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('an item with showHint false renders no description slot', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({
      anchor,
      items: [
        { id: 'a', label: 'A', hint: 'Hidden hint', showHint: false, onSelect() {} },
        { id: 'b', label: 'B', hint: 'Visible hint', onSelect() {} },
      ],
    });
    const [first, second] = document.querySelectorAll('[role="menuitem"]');
    assert.equal(first.querySelector('.sst-menu__hint'), null);
    assert.equal(second.querySelector('.sst-menu__hint').textContent, 'Visible hint');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('a titled separator between two titled ones collapses to one divider', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({
      anchor,
      items: [
        { id: 'a', label: 'A', onSelect() {} },
        { separator: true, label: 'One' },
        { separator: true, label: 'Two' },
        { id: 'b', label: 'B', onSelect() {} },
      ],
    });
    const separators = document.querySelectorAll('[role="separator"]');
    assert.equal(separators.length, 1);
    assert.equal(separators[0].getAttribute('aria-label'), 'One');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('an item with a preview gets a trailing eye with the Preview label', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({
      anchor,
      items: [
        { id: 'a', label: 'A', onSelect() {}, preview() {} },
        { id: 'b', label: 'B', onSelect() {} },
      ],
    });
    const [first, second] = document.querySelectorAll('.sst-menu__item');
    const eye = first.querySelector('.sst-menu__preview');
    assert.ok(eye, 'the previewable row has an eye');
    assert.equal(eye.tagName, 'BUTTON');
    assert.equal(eye.getAttribute('aria-label'), t('preview.open'));
    assert.equal(eye.getAttribute('title'), t('preview.open'));
    assert.ok(eye.querySelector('svg'), 'the eye is an svg glyph');
    assert.equal(eye.tabIndex, -1, 'the eye stays out of the Tab order');
    assert.equal(first.classList.contains('sst-menu__item--previewable'), true);
    assert.equal(second.querySelector('.sst-menu__preview'), null, 'other rows have no eye');
    assert.equal(second.classList.contains('sst-menu__item--previewable'), false);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('clicking the eye runs the preview and closes the menu without the action', () => {
  const { document, anchor, cleanup } = setup();
  let previewed = 0;
  let selected = 0;
  try {
    openShareMenu({
      anchor,
      items: [{
        id: 'a',
        label: 'A',
        onSelect: () => { selected += 1; },
        preview: () => { previewed += 1; },
      }],
    });
    document.querySelector('.sst-menu__preview').click();
    assert.equal(previewed, 1);
    assert.equal(selected, 0, 'the action itself is not run');
    assert.equal(isShareMenuOpen(), false, 'the menu closes so the dialog can open');
    assert.equal(anchor.getAttribute('aria-expanded'), 'false');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('clicking the row body still runs the action, not the preview', () => {
  const { document, anchor, cleanup } = setup();
  let previewed = 0;
  let selected = 0;
  try {
    openShareMenu({
      anchor,
      items: [{
        id: 'a',
        label: 'A',
        onSelect: () => { selected += 1; },
        preview: () => { previewed += 1; },
      }],
    });
    document.querySelector('.sst-menu__label').click();
    assert.equal(selected, 1);
    assert.equal(previewed, 0);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('ArrowRight enters the eye and Enter there previews; ArrowLeft returns', () => {
  const { document, anchor, cleanup } = setup();
  const env = { document, window: document.defaultView };
  let previewed = 0;
  let selected = 0;
  try {
    openShareMenu({
      anchor,
      items: [{
        id: 'a',
        label: 'A',
        onSelect: () => { selected += 1; },
        preview: () => { previewed += 1; },
      }],
    });
    const row = document.querySelector('.sst-menu__item');
    const eye = document.querySelector('.sst-menu__preview');
    assert.equal(document.activeElement, row);

    press(env, 'ArrowRight');
    assert.equal(document.activeElement, eye, 'focus moves to the eye');

    press(env, 'ArrowLeft');
    assert.equal(document.activeElement, row, 'focus moves back to the row');

    press(env, 'ArrowRight');
    press(env, 'Enter');
    assert.equal(previewed, 1);
    assert.equal(selected, 0);
    assert.equal(isShareMenuOpen(), false);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('ArrowRight on a row without an eye does nothing', () => {
  const { document, anchor, cleanup } = setup();
  const env = { document, window: document.defaultView };
  try {
    openShareMenu({ anchor, items: [{ id: 'a', label: 'A', onSelect() {} }] });
    press(env, 'ArrowRight');
    assert.equal(document.activeElement, document.querySelector('.sst-menu__item'));
    assert.equal(isShareMenuOpen(), true);
  } finally {
    closeShareMenu();
    cleanup();
  }
});
