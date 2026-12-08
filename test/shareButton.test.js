import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  mountShareButton,
  removeShareButtons,
  restyleShareButtons,
  installClickDelegate,
  uninstallClickDelegate,
  MARK_ATTR,
} from '../src/features/shareButton/inject.js';
import {
  initShareButtonFeature,
  applyShareButtonSettings,
  syncPosts,
  getMountStats,
  setMenuOpener,
} from '../src/features/shareButton/index.js';
import { registerSite } from '../src/sites/index.js';
import { getSettings, saveSettings } from '../src/core/settings.js';
import { SETTINGS_KEY } from '../src/core/constants.js';
import { openShareMenu, closeShareMenu } from '../src/ui/shareMenu.js';

const SITE_URL = 'https://fake.example/p/1';

/**
 * The adapter used by the pinned mount tests (they only need an id and a
 * mount point).
 */
function adapter(overrides = {}) {
  return {
    id: 'x', name: 'X', containerSelector: 'main',
    getMountPoint: (post) => post.querySelector('.actions'),
    ...overrides,
  };
}

/**
 * A resolvable adapter for the lifecycle tests. `twitter` is a real settings
 * key (unknown ids are disabled), and its hosts point at the test URL.
 */
function siteAdapter(overrides = {}) {
  return {
    id: 'twitter',
    name: 'Twitter',
    hosts: ['fake.example'],
    containerSelector: 'main',
    findPosts: (root) => Array.from(root.querySelectorAll('article')),
    resolvePost: (node) => node.closest('article'),
    getMountPoint: (post) => post.querySelector('.actions'),
    ...overrides,
  };
}

/** Install an in-memory localStorage for this test. Returns a restore fn. */
function installStorage(patch = null) {
  const store = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
    key: (index) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
  if (patch) saveWith(patch);
  return () => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  };
}

/** Merge a partial settings patch into the stored record. */
function saveWith(patch) {
  const base = getSettings();
  const next = { ...base, ...patch };
  if (patch.sites) next.sites = { ...base.sites, ...patch.sites };
  if (patch.button) next.button = { ...base.button, ...patch.button };
  saveSettings(next);
}

/**
 * Module state (observers, settle timer, buttons) is torn down by applying the
 * settings with the feature disabled. The DOM must still be installed when
 * this runs.
 */
function teardownFeature() {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  globalThis.localStorage = {
    getItem: (key) => (key === SETTINGS_KEY ? '{"enabled":false}' : null),
    setItem() {},
    removeItem() {},
  };
  try {
    applyShareButtonSettings();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
}

/**
 * Poll for a node until it appears or the timeout expires.
 *
 * @param {() => Element|null} find
 * @param {number} [timeoutMs]
 * @returns {Promise<Element|null>}
 */
async function waitFor(find, timeoutMs = 1500) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = find();
    if (found) return found;
    if (Date.now() >= deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

// --- Pinned mount tests --------------------------------------------------

test('mounts one button with a11y attributes and marks the post', () => {
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
  );
  try {
    const post = document.querySelector('article');
    assert.equal(mountShareButton(adapter(), post, () => {}), true);
    const button = post.querySelector('.sst-share-btn');
    assert.equal(button.tagName, 'BUTTON');
    assert.equal(button.getAttribute('aria-haspopup'), 'menu');
    assert.equal(button.getAttribute('aria-expanded'), 'false');
    assert.ok(button.getAttribute('aria-label'));
    assert.equal(post.getAttribute(MARK_ATTR), '1');
  } finally {
    cleanup();
  }
});

test('mounts into an open shadow root and injects its stylesheet', () => {
  const { document, cleanup } = installDom('<article></article>');
  try {
    const post = document.querySelector('article');
    const shadow = post.attachShadow({ mode: 'open' });
    const share = document.createElement('button');
    share.className = 'share';
    shadow.append(share);

    const shadowAdapter = adapter({
      getMountPoint: (p) => p.shadowRoot.querySelector('.share'),
    });
    assert.equal(mountShareButton(shadowAdapter, post, () => {}), true);

    const button = shadow.querySelector('.sst-share-btn');
    assert.ok(button, 'the button lives inside the shadow root');
    assert.ok(shadow.querySelector('style[data-sst-button]'), 'shadow styles were injected');
    assert.equal(post.getAttribute(MARK_ATTR), '1');

    // A second sync must find the shadow button, not duplicate it.
    assert.equal(mountShareButton(shadowAdapter, post, () => {}), true);
    assert.equal(shadow.querySelectorAll('.sst-share-btn').length, 1);
  } finally {
    cleanup();
  }
});

test('mounting twice does not duplicate the button', () => {
  const { document, cleanup } = installDom('<article><div class="actions"></div></article>');
  try {
    const post = document.querySelector('article');
    mountShareButton(adapter(), post, () => {});
    mountShareButton(adapter(), post, () => {});
    assert.equal(post.querySelectorAll('.sst-share-btn').length, 1);
  } finally {
    cleanup();
  }
});

test('falls back to the post footer, then skips a post with neither', () => {
  const { document, cleanup } = installDom(
    '<article id="a"><footer></footer></article><article id="b"></article>',
  );
  try {
    const a = document.getElementById('a');
    const b = document.getElementById('b');
    assert.equal(mountShareButton(adapter({ getMountPoint: () => null }), a, () => {}), true);
    assert.ok(a.querySelector('footer .sst-share-btn'));
    assert.equal(mountShareButton(adapter({ getMountPoint: () => null }), b, () => {}), false);
    assert.equal(b.querySelector('.sst-share-btn'), null);
  } finally {
    cleanup();
  }
});

test('click reports the adapter and post; remove clears every button', () => {
  const { document, cleanup } = installDom('<article><div class="actions"></div></article>');
  try {
    const post = document.querySelector('article');
    let got = null;
    mountShareButton(adapter(), post, (a, p) => { got = [a.id, p === post]; });
    post.querySelector('.sst-share-btn').click();
    assert.deepEqual(got, ['x', true]);
    removeShareButtons(document);
    assert.equal(document.querySelector('.sst-share-btn'), null);
    assert.equal(post.hasAttribute(MARK_ATTR), false);
  } finally {
    cleanup();
  }
});

// --- Button presentation -------------------------------------------------

test('honours the monochrome button style and hides the tooltip', () => {
  const restore = installStorage({ button: { style: 'mono', showTooltip: false } });
  const { document, cleanup } = installDom('<article><div class="actions"></div></article>');
  try {
    const post = document.querySelector('article');
    mountShareButton(adapter(), post, () => {});
    const button = post.querySelector('.sst-share-btn');
    assert.ok(button.classList.contains('sst-share-btn--mono'));
    assert.equal(button.hasAttribute('title'), false);
  } finally {
    restore();
    cleanup();
  }
});

test('the custom style paints the picked colour and keeps the plane readable', () => {
  const restore = installStorage({ button: { style: 'custom', customColor: '#123456' } });
  const { document, cleanup } = installDom('<article><div class="actions"></div></article>');
  try {
    const post = document.querySelector('article');
    mountShareButton(adapter(), post, () => {});
    const button = post.querySelector('.sst-share-btn');
    assert.ok(button.classList.contains('sst-share-btn--custom'));
    assert.equal(button.style.backgroundColor, 'rgb(18, 52, 86)');
    assert.equal(button.style.color, 'rgb(255, 255, 255)');

    // A pale colour flips the glyph to near-black instead of white.
    saveWith({ button: { style: 'custom', customColor: '#fafafa' } });
    const second = document.createElement('article');
    second.innerHTML = '<div class="actions"></div>';
    document.body.appendChild(second);
    mountShareButton(adapter(), second, () => {});
    const light = second.querySelector('.sst-share-btn');
    assert.equal(light.style.color, 'rgb(31, 35, 40)');
  } finally {
    restore();
    cleanup();
  }
});

test('a style change restyles mounted buttons without remounting them', () => {
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
    { url: SITE_URL },
  );
  try {
    registerSite(siteAdapter());
    syncPosts();
    const button = document.querySelector('.sst-share-btn');
    assert.equal(button.classList.contains('sst-share-btn--custom'), false);
    const markerBefore = document.querySelector('article').getAttribute(MARK_ATTR);

    saveWith({ button: { style: 'custom', customColor: '#ff8800' } });
    applyShareButtonSettings();

    const same = document.querySelector('.sst-share-btn');
    assert.equal(same, button, 'the same node is kept, so its place in the action bar survives');
    assert.equal(same.classList.contains('sst-share-btn--custom'), true);
    assert.equal(same.style.backgroundColor, 'rgb(255, 136, 0)');
    assert.ok(document.querySelector('.sst-share-btn[data-sst-adapter="twitter"]'));
    assert.equal(document.querySelector('article').getAttribute(MARK_ATTR), markerBefore);

    saveWith({ button: { style: 'brand' } });
    applyShareButtonSettings();
    assert.equal(same.classList.contains('sst-share-btn--custom'), false);
    assert.equal(same.style.backgroundColor, '', 'the brand style drops the inline colour');
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

// --- Lifecycle -----------------------------------------------------------

test('syncPosts mounts every unique post reported by findPosts', () => {
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article id="a"><div class="actions"></div></article>'
      + '<article id="b"><div class="actions"></div></article></main>',
    { url: SITE_URL },
  );
  try {
    registerSite(siteAdapter({
      findPosts: (root) => {
        const posts = Array.from(root.querySelectorAll('article'));
        // The same post twice: the Set must keep a single mount.
        return [...posts, posts[0]];
      },
    }));
    syncPosts();
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 2);
    assert.deepEqual(getMountStats(), { containers: 1, posts: 2, mounted: 2 });
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

test('no matching adapter leaves the page untouched and reports zeros', () => {
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
    { url: 'https://unmatched.example/p/1' },
  );
  try {
    syncPosts();
    assert.deepEqual(getMountStats(), { containers: 0, posts: 0, mounted: 0 });
    assert.equal(document.querySelector('.sst-share-btn'), null);
    assert.equal(document.querySelector(`[${MARK_ATTR}]`), null);
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

test('no adapter resolved performs no document-wide button sweep', () => {
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
    { url: 'https://unmatched.example/p/1' },
  );
  const original = document.querySelectorAll;
  let starScans = 0;
  document.querySelectorAll = function patched(selector) {
    if (selector === '*') starScans += 1;
    return original.call(this, selector);
  };
  try {
    applyShareButtonSettings();
    assert.equal(starScans, 0, 'no shadow-root walk on an unmatched host');
    assert.deepEqual(getMountStats(), { containers: 0, posts: 0, mounted: 0 });
  } finally {
    document.querySelectorAll = original;
    teardownFeature();
    restore();
    cleanup();
  }
});

test('syncPosts removes mounted buttons when no adapter resolves anymore', () => {
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
    { url: SITE_URL },
  );
  let active = true;
  try {
    // A match predicate lets this test turn resolution off on the same URL.
    registerSite(siteAdapter({ hosts: [], match: () => active }));
    syncPosts();
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 1);

    active = false;
    syncPosts();

    assert.equal(document.querySelectorAll('.sst-share-btn').length, 0);
    assert.equal(document.querySelector(`[${MARK_ATTR}]`), null);
    assert.deepEqual(getMountStats(), { containers: 0, posts: 0, mounted: 0 });
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

test('a re-render that drops the button re-mounts exactly one', () => {
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
    { url: SITE_URL },
  );
  try {
    registerSite(siteAdapter());
    syncPosts();
    const post = document.querySelector('article');
    assert.equal(getMountStats().mounted, 1);

    // The site rebuilds the actions bar and the button disappears; the marker
    // is stale because the post itself survived.
    post.removeChild(post.querySelector('.sst-share-btn'));
    syncPosts();

    assert.equal(post.querySelectorAll('.sst-share-btn').length, 1);
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 1);
    assert.equal(getMountStats().mounted, 1);
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

test('a mount point that appears later is picked up on the next sync', () => {
  // YouTube renders the post shell before its action bar. A null mount point
  // must fail without marking the post, so the next pass mounts correctly
  // instead of the button sticking to a weaker fallback forever.
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article><div id="shell"></div></article></main>',
    { url: SITE_URL },
  );
  try {
    registerSite(siteAdapter({ getMountPoint: (post) => post.querySelector('.actions') }));

    syncPosts();
    const post = document.querySelector('article');
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 0);
    assert.equal(post.hasAttribute(MARK_ATTR), false, 'a failed mount must not mark the post');

    const actions = document.createElement('div');
    actions.className = 'actions';
    document.getElementById('shell').appendChild(actions);
    syncPosts();

    const button = post.querySelector('.sst-share-btn');
    assert.ok(button, 'the retry mounts the button');
    assert.equal(button.previousSibling, actions, 'the button goes right after its mount point');
    assert.equal(post.getAttribute(MARK_ATTR), '1');
    assert.equal(getMountStats().mounted, 1);
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

test('disabling the site removes every button and its marker', () => {
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
    { url: SITE_URL },
  );
  try {
    registerSite(siteAdapter());
    syncPosts();
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 1);

    saveWith({ sites: { twitter: false } });
    applyShareButtonSettings();

    assert.equal(document.querySelectorAll('.sst-share-btn').length, 0);
    assert.equal(document.querySelector(`[${MARK_ATTR}]`), null);
    assert.deepEqual(getMountStats(), { containers: 0, posts: 0, mounted: 0 });
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

test('a disabled feature never queries or touches the DOM', () => {
  const restore = installStorage({ enabled: false });
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
    { url: SITE_URL },
  );
  let lookups = 0;
  try {
    registerSite(siteAdapter({
      findPosts: (root) => {
        lookups += 1;
        return Array.from(root.querySelectorAll('article'));
      },
    }));
    applyShareButtonSettings();
    assert.equal(lookups, 0);
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 0);
    assert.equal(document.querySelector(`[${MARK_ATTR}]`), null);
    assert.deepEqual(getMountStats(), { containers: 0, posts: 0, mounted: 0 });
  } finally {
    restore();
    cleanup();
  }
});

test('a light-DOM sync never runs the shadow-root star sweep', () => {
  // The deep helper walks `querySelectorAll('*')` per scope. Every adapter
  // except Reddit renders in the light DOM, so the hot path must not pay it.
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<main><article><div class="actions"></div></article></main>',
    { url: SITE_URL },
  );
  try {
    registerSite(siteAdapter());

    const original = document.querySelectorAll;
    let starScans = 0;
    document.querySelectorAll = function patched(selector) {
      if (selector === '*') starScans += 1;
      return original.call(this, selector);
    };
    try {
      applyShareButtonSettings();
      assert.equal(starScans, 0);
    } finally {
      document.querySelectorAll = original;
    }
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 1);
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

test('a replaced feed container is rediscovered and mounted on the new content', async () => {
  // Starting on a feed and navigating into a post makes the host replace the
  // container we were observing (YouTube does this between the home and watch
  // pages). The old container observer would go dark; the ancestor watchers
  // must notice the swap and mount on the new content without a URL change.
  const restore = installStorage();
  const { document, cleanup } = installDom(
    '<div id="app"><div id="content">'
      + '<article id="old"><div class="actions"></div></article>'
      + '</div></div>',
    { url: SITE_URL },
  );
  try {
    registerSite(siteAdapter({ containerSelector: '#content' }));
    applyShareButtonSettings();
    assert.equal(
      document.querySelector('.sst-share-btn')?.closest('article')?.id,
      'old',
      'the first page is mounted',
    );

    const app = document.getElementById('app');
    const next = document.createElement('div');
    next.id = 'content';
    next.innerHTML = '<article id="new"><div class="actions"></div></article>';
    app.replaceChild(next, document.getElementById('content'));

    const button = await waitFor(() => next.querySelector('.sst-share-btn'));
    assert.ok(button, 'the swapped-in container gets a button');
    assert.equal(button.closest('article').id, 'new');
  } finally {
    teardownFeature();
    restore();
    cleanup();
  }
});

test('restyle and removal use tracked buttons, not a document-wide scan', () => {
  const { document, cleanup } = installDom('<article><div class="actions"></div></article>');
  const post = document.querySelector('article');
  mountShareButton(adapter(), post, () => {});

  const original = document.querySelectorAll;
  let starScans = 0;
  document.querySelectorAll = function patched(selector) {
    if (selector === '*') starScans += 1;
    return original.call(this, selector);
  };
  try {
    assert.equal(restyleShareButtons(document), 1);
    assert.equal(removeShareButtons(document), 1);
    assert.equal(starScans, 0, 'the tracked set replaces the shadow-root sweep');
  } finally {
    document.querySelectorAll = original;
    cleanup();
  }
});

// --- Click delegate ------------------------------------------------------

test('the click delegate re-resolves a replaced post and ignores page clicks', () => {
  const { window, document, cleanup } = installDom(
    '<article><div class="actions"></div></article>',
    { url: SITE_URL },
  );
  const post = document.querySelector('article');
  const calls = [];
  const fake = adapter({ id: 'twitter', resolvePost: (node) => node.closest('article') });

  installClickDelegate();
  try {
    assert.equal(mountShareButton(fake, post, (a, p, b) => calls.push({ a, p, b })), true);
    const button = post.querySelector('.sst-share-btn');

    // The host swaps the post but keeps (reuses) our button, so the WeakMap's
    // stored post is stale while the event still reaches the document.
    const clone = post.cloneNode(false);
    post.replaceWith(clone);
    clone.appendChild(button);
    assert.equal(button.isConnected, true);

    button.click();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].a.id, 'twitter');
    assert.equal(calls[0].p, document.querySelector('article'));
    assert.equal(calls[0].b, button);

    // A click on a page node is ignored untouched: no opener, no preventDefault.
    const pageEvent = new window.Event('click', { bubbles: true, cancelable: true });
    document.body.dispatchEvent(pageEvent);
    assert.equal(calls.length, 1);
    assert.equal(pageEvent.defaultPrevented, false);
  } finally {
    uninstallClickDelegate();
    cleanup();
  }
});

// --- Navigation ----------------------------------------------------------

// Must stay last in this file (and after any test that opens the menu):
// `watchNavigation` patches history once per process, binding the first
// installed DOM. The feature's own listeners stay subscribed for the rest of
// the process, so this test owns its DOM until it finishes.
test('navigation re-syncs without duplicate buttons or double activation', () => {
  const restore = installStorage();
  const { document, cleanup } = installDom('<main></main>', { url: SITE_URL });
  let opens = 0;
  try {
    registerSite(siteAdapter());
    setMenuOpener((a, p, anchor) => {
      opens += 1;
      openShareMenu({ anchor });
    });
    initShareButtonFeature();

    // Content mounts after the initial apply: navigation re-runs the sync.
    document.querySelector('main').innerHTML = '<article><div class="actions"></div></article>';
    document.defaultView.history.pushState({}, '', '/p/2');

    assert.equal(document.querySelectorAll('.sst-share-btn').length, 1);
    const button = document.querySelector('.sst-share-btn');
    assert.ok(button);

    // One click must activate exactly once (the delegate is the only path).
    button.click();
    assert.equal(opens, 1);
    assert.equal(document.querySelectorAll('.sst-menu').length, 1);
    button.click();
    assert.equal(opens, 2);
    assert.equal(document.querySelectorAll('.sst-menu').length, 1);

    // A second navigation keeps a single button and closes the menu.
    document.defaultView.history.pushState({}, '', '/p/3');
    assert.equal(document.querySelectorAll('.sst-share-btn').length, 1);
    assert.ok(document.querySelectorAll('.sst-menu').length <= 1);
  } finally {
    closeShareMenu();
    teardownFeature();
    restore();
    cleanup();
  }
});
