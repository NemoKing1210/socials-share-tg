import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { closeShareMenu, openShareMenu } from '../src/ui/shareMenu.js';

function setup() {
  const env = installDom(
    '<button id="anchor">T</button><button id="return">R</button>',
  );
  return {
    ...env,
    anchor: env.document.getElementById('anchor'),
    returnTo: env.document.getElementById('return'),
  };
}

function press(env, key, modifiers = {}) {
  env.document.dispatchEvent(new env.window.KeyboardEvent('keydown', {
    key,
    ctrlKey: modifiers.ctrl === true,
    altKey: modifiers.alt === true,
    shiftKey: modifiers.shift === true,
    metaKey: modifiers.meta === true,
    bubbles: true,
  }));
}

const items = (hit) => [
  { id: 'a', label: 'A', onSelect: () => { hit.push('a'); } },
  { separator: true, label: 'More' },
  { id: 'b', label: 'B', onSelect: () => { hit.push('b'); } },
  { id: 'c', label: 'C', onSelect: () => { hit.push('c'); } },
];

test('action rows carry a number keycap and aria-keyshortcuts; dividers do not', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({ anchor, items: items([]) });
    const rows = [...document.querySelectorAll('.sst-menu__item')];
    assert.equal(rows.length, 3);
    assert.deepEqual(
      rows.map((row) => row.querySelector('.sst-menu__key').textContent),
      ['1', '2', '3'],
    );
    assert.deepEqual(
      rows.map((row) => row.getAttribute('aria-keyshortcuts')),
      ['1', '2', '3'],
    );
    assert.equal(document.querySelector('[role="separator"] .sst-menu__key'), null);
    assert.equal(rows[0].querySelector('.sst-menu__key').getAttribute('aria-hidden'), 'true');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('pressing a digit runs that action and closes the menu', () => {
  const { document, anchor, window, cleanup } = setup();
  const hit = [];
  try {
    openShareMenu({ anchor, items: items(hit) });
    press({ document, window }, '2');
    assert.deepEqual(hit, ['b']);
    assert.equal(document.querySelector('.sst-menu'), null);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('a digit with Ctrl, Alt or Meta does not trigger a row', () => {
  const { document, anchor, window, cleanup } = setup();
  const hit = [];
  try {
    openShareMenu({ anchor, items: items(hit) });
    press({ document, window }, '2', { ctrl: true });
    press({ document, window }, '2', { alt: true });
    press({ document, window }, '2', { meta: true });
    assert.deepEqual(hit, []);
    assert.ok(document.querySelector('.sst-menu'), 'the menu stays open');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('the preview eye sits before the number keycap', () => {
  const { document, anchor, cleanup } = setup();
  try {
    openShareMenu({
      anchor,
      items: [{ id: 'a', label: 'A', onSelect() {}, preview() {} }],
    });
    const trailing = document.querySelector('.sst-menu__trailing');
    const controls = [...trailing.children];
    assert.equal(controls.length, 2);
    assert.equal(controls[0].classList.contains('sst-menu__preview'), true,
      'the eye comes first');
    assert.equal(controls[1].classList.contains('sst-menu__key'), true,
      'the digit stays at the far right');
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('only the first nine actions get a number', () => {
  const { document, anchor, cleanup } = setup();
  const many = Array.from({ length: 10 }, (_, index) => ({
    id: `item-${index}`,
    label: `Item ${index}`,
    onSelect() {},
  }));
  try {
    openShareMenu({ anchor, items: many });
    const rows = [...document.querySelectorAll('.sst-menu__item')];
    assert.equal(rows[8].querySelector('.sst-menu__key').textContent, '9');
    assert.equal(rows[9].querySelector('.sst-menu__key'), null);
    assert.equal(rows[9].hasAttribute('aria-keyshortcuts'), false);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

test('the centered placement ignores the anchor and sits in the middle', () => {
  const { document, window, anchor, cleanup } = setup();
  const proto = window.HTMLElement.prototype;
  const original = proto.getBoundingClientRect;
  try {
    proto.getBoundingClientRect = function measure() {
      if (this.classList && this.classList.contains('sst-menu')) {
        return {
          x: 0, y: 0, top: 0, left: 0, right: 240, bottom: 300, width: 240, height: 300,
          toJSON() {},
        };
      }
      return original.call(this);
    };

    openShareMenu({ anchor, placement: 'center', items: items([]) });
    const menu = document.querySelector('.sst-menu');
    assert.equal(menu.classList.contains('sst-menu--center'), true);
    assert.equal(menu.style.left, `${Math.max(8, (window.innerWidth - 240) / 2)}px`);
    assert.equal(menu.style.top, `${Math.max(8, (window.innerHeight - 300) / 2)}px`);
    assert.equal(anchor.getAttribute('aria-expanded'), null, 'a centered menu decorates no anchor');
  } finally {
    closeShareMenu();
    proto.getBoundingClientRect = original;
    cleanup();
  }
});

test('a centered menu returns focus to the requested element on Escape', () => {
  const { document, window, returnTo, cleanup } = setup();
  try {
    returnTo.focus();
    openShareMenu({
      anchor: null,
      placement: 'center',
      returnFocus: returnTo,
      items: items([]),
    });
    assert.equal(document.activeElement, document.querySelector('.sst-menu__item'));
    press({ document, window }, 'Escape');
    assert.equal(document.activeElement, returnTo);
  } finally {
    closeShareMenu();
    cleanup();
  }
});

/**
 * Open a post-placed menu against a fake post box. The menu measures 240×300,
 * the jsdom viewport is 1024×768.
 *
 * @param {{ top: number, left: number, right: number, bottom: number }} box
 */
function openBesidePost(box) {
  const { document, window, cleanup } = setup();
  const proto = window.HTMLElement.prototype;
  const original = proto.getBoundingClientRect;
  proto.getBoundingClientRect = function measure() {
    if (this.classList && this.classList.contains('sst-menu')) {
      return {
        x: 0, y: 0, top: 0, left: 0, right: 240, bottom: 300, width: 240, height: 300,
        toJSON() {},
      };
    }
    return original.call(this);
  };
  const post = document.createElement('article');
  post.getBoundingClientRect = () => ({
    ...box,
    width: box.right - box.left,
    height: box.bottom - box.top,
    toJSON() {},
  });
  document.body.appendChild(post);
  openShareMenu({ anchor: post, placement: 'post', items: items([]) });
  const menu = document.querySelector('.sst-menu');
  return {
    menu,
    post,
    finish() {
      closeShareMenu();
      proto.getBoundingClientRect = original;
      cleanup();
    },
  };
}

test('the post placement sits to the right of the active post', () => {
  const { menu, post, finish } = openBesidePost({ top: 100, left: 40, right: 640, bottom: 500 });
  try {
    assert.equal(menu.classList.contains('sst-menu--post'), true);
    assert.equal(menu.style.left, '652px', '12 px right of the post');
    assert.equal(menu.style.top, '100px', 'aligned with the post top');
    assert.equal(post.getAttribute('aria-expanded'), null,
      'the post is a location, not a menu button');
  } finally {
    finish();
  }
});

test('the post placement falls back to the left side when the right one overflows', () => {
  const { menu, finish } = openBesidePost({ top: 100, left: 800, right: 1000, bottom: 500 });
  try {
    assert.equal(menu.style.left, '548px', 'the menu ends 12 px left of the post');
  } finally {
    finish();
  }
});

test('the post placement is clamped to the bottom of the viewport', () => {
  const { menu, finish } = openBesidePost({ top: 600, left: 40, right: 640, bottom: 760 });
  try {
    assert.equal(menu.style.top, `${768 - 300 - 8}px`);
  } finally {
    finish();
  }
});

test('a post that spans the viewport puts the menu below it', () => {
  const { menu, finish } = openBesidePost({ top: 0, left: 0, right: 1024, bottom: 400 });
  try {
    assert.equal(menu.style.left, '8px');
    assert.equal(menu.style.top, '412px');
  } finally {
    finish();
  }
});
