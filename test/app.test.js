import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { SETTINGS_KEY, SITE_IDS } from '../src/core/constants.js';
import { emit } from '../src/core/bus.js';
import { Codes, createLogger, getLogEntries } from '../src/core/logger/index.js';
import { configureLocale, getLocale, t } from '../src/i18n/index.js';
import { TRANSLATIONS } from '../src/i18n/locales/index.js';
import { listSites, registerSite } from '../src/sites/index.js';
import { initSettingsFeature, openSettings } from '../src/features/settings/index.js';
import { closeSettingsPanel } from '../src/features/settings/panel.js';
import { applyShareButtonSettings } from '../src/features/shareButton/index.js';
import { closePreviewModal, openPreviewModal } from '../src/ui/previewModal.js';
import { closeShareMenu, openShareMenu } from '../src/ui/shareMenu.js';
import { closeSharePreview, openSharePreview } from '../src/ui/sharePreview.js';
import {
  init,
  registerMenuCommands,
  resetOverlaysOnNavigation,
} from '../src/app.js';

/**
 * One jsdom window for the whole file. The navigation watcher patches a
 * window once and keeps its listener set module-wide, so a fresh window per
 * test would stop receiving `pushState` notifications. Each test resets the
 * body and the URL instead.
 */
const env = installDom('', { url: 'https://example.com/start' });
// jsdom has no layout engine; overlays call this when releasing their lock.
window.scrollTo = () => {};
test.after(() => env.cleanup());

/** The site id used by the synthetic adapter below (a real settings key). */
const KNOWN_PATH_PREFIX = '/known';

/** A minimal adapter resolved by pathname so the page can change site in-test. */
const fakeTwitter = {
  id: 'twitter',
  name: 'Twitter',
  hosts: [],
  match: (loc) => typeof loc?.pathname === 'string'
    && loc.pathname.startsWith(KNOWN_PATH_PREFIX),
  containerSelector: 'main',
  findPosts: (root) => Array.from(root.querySelectorAll('article')),
  resolvePost: (node) => node.closest('article'),
  getMountPoint: (post) => post.querySelector('.actions'),
  getUrl: () => 'https://example.com/known/1',
  getTitle: () => 'Post',
  getAuthor: () => ({ name: 'Author', handle: '@author' }),
  getText: () => 'Post text',
  getMedia: () => [],
  getCaptureNode: (post) => post,
  getTheme: () => 'light',
};

/** Point the shared window at `path` and replace the page body. */
function resetPage(path, html = '') {
  document.body.innerHTML = html;
  window.history.replaceState({}, '', path);
}

/** Replace storage with an empty in-memory backend (default settings apply). */
function freshStorage() {
  const store = new Map();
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
}

/** Remove script-manager globals a previous test may have installed. */
function clearManagerGlobals() {
  delete globalThis.GM_getValue;
  delete globalThis.GM_setValue;
  delete globalThis.GM_registerMenuCommand;
}

/**
 * Poll for a node until it appears or the timeout expires.
 *
 * @param {() => Element|null} find
 * @param {number} timeoutMs
 * @returns {Promise<Element|null>}
 */
async function waitFor(find, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = find();
    if (found) return found;
    if (Date.now() >= deadline) return null;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
}

test('importing the composition root registers all 14 adapters plus generic', () => {
  const ids = new Set(listSites().map((adapter) => adapter.id));
  assert.deepEqual(
    [...ids].sort(),
    [...SITE_IDS, 'generic'].sort(),
  );
});

test('init on an unsupported page creates no UI, starts no observer and runs no document-wide scan', async () => {
  freshStorage();
  clearManagerGlobals();
  resetPage('/unsupported');

  const RealObserver = globalThis.MutationObserver;
  let constructed = 0;
  globalThis.MutationObserver = class SpyObserver extends RealObserver {
    constructor(...args) {
      super(...args);
      constructed += 1;
    }
  };

  const originalQuery = document.querySelectorAll;
  let starScans = 0;
  document.querySelectorAll = function patched(selector) {
    if (selector === '*') starScans += 1;
    return originalQuery.call(this, selector);
  };

  try {
    // A fresh module instance owns its own `booted` flag; adapters are shared.
    const { init: freshInit } = await import('../src/app.js?case=unsupported');
    freshInit();

    assert.equal(constructed, 0, 'no MutationObserver should be constructed');
    assert.equal(starScans, 0, 'the shadow-root button sweep must not run');
    assert.equal(document.querySelector('[class*="sst-"], [id^="sst-"]'), null);
  } finally {
    document.querySelectorAll = originalQuery;
    globalThis.MutationObserver = RealObserver;
  }
});

test('init mounts a share button on a supported page within the settle window', async () => {
  freshStorage();
  clearManagerGlobals();
  resetPage(
    `${KNOWN_PATH_PREFIX}/1`,
    '<main><article><p>Post text</p><div class="actions"></div></article></main>',
  );
  registerSite(fakeTwitter);

  const { init: freshInit } = await import('../src/app.js?case=known');
  freshInit();

  const button = await waitFor(
    () => document.querySelector('.sst-share-btn'),
    2000,
  );
  assert.ok(button, 'the share button should be mounted');
  assert.ok(button.closest('article'), 'the button should live inside the post');
});

test('a framework navigation event re-syncs after the host swaps the content', async () => {
  // YouTube reports a finished in-app navigation with `yt-navigate-finish`
  // after the new page is rendered, and the History patch is not always
  // visible inside a userscript sandbox.
  freshStorage();
  clearManagerGlobals();
  resetPage(
    `${KNOWN_PATH_PREFIX}/spa`,
    '<main><article><div class="actions"></div></article></main>',
  );
  registerSite(fakeTwitter);

  const { init: freshInit } = await import('../src/app.js?case=spa');
  freshInit();
  assert.ok(document.querySelector('.sst-share-btn'), 'the first page is mounted');

  // The SPA replaces the page content, then announces the navigation.
  document.querySelector('main').innerHTML = '<article><div class="actions"></div></article>';
  document.dispatchEvent(new window.CustomEvent('yt-navigate-finish', { bubbles: true }));

  assert.equal(
    document.querySelectorAll('.sst-share-btn').length,
    1,
    'the new content is mounted without a duplicate',
  );
});

test('registerMenuCommands wires both entries and the settings callback opens the panel', async () => {
  freshStorage();
  const registrations = [];
  globalThis.GM_registerMenuCommand = (caption, callback) => {
    registrations.push({ caption, callback });
  };

  try {
    const { registerMenuCommands: register } = await import('../src/app.js?case=menu');
    let opened = 0;
    register({
      openSettings: () => {
        opened += 1;
      },
      diagnose: async () => ({
        siteId: '',
        containers: 0,
        posts: 0,
        mounted: 0,
      }),
    });

    assert.equal(registrations.length, 2);
    const settingsEntry = registrations.find(
      (entry) => entry.caption === t('settings.title'),
    );
    assert.ok(settingsEntry, 'settings entry is registered');
    settingsEntry.callback();
    assert.equal(opened, 1);

    const diagnoseEntry = registrations.find(
      (entry) => entry.caption === t('sites.diagnose'),
    );
    assert.ok(diagnoseEntry, 'diagnose entry is registered');
    await diagnoseEntry.callback();
    assert.ok(document.querySelector('.sst-toast'), 'diagnosis shows a toast');
    // Dismiss it so its auto-hide timer does not keep the runner alive.
    for (const close of document.querySelectorAll('.sst-toast__close')) close.click();
  } finally {
    delete globalThis.GM_registerMenuCommand;
  }
});

test('the logging setting configures the logger at boot and on save', async () => {
  freshStorage();
  clearManagerGlobals();
  resetPage('/logging');
  globalThis.localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({ logging: { enabled: true } }),
  );

  const { init: freshInit } = await import('../src/app.js?case=logging');
  freshInit();

  const log = createLogger('app-test');
  log.warn(Codes.SETTINGS_LOAD, 'logging-on');
  assert.ok(
    getLogEntries().some((entry) => entry.message === 'logging-on'),
    'enabled logging buffers a warning after boot',
  );

  globalThis.localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({ logging: { enabled: false } }),
  );
  emit('settings:general', { enabled: true });
  log.warn(Codes.SETTINGS_LOAD, 'logging-off');
  assert.equal(
    getLogEntries().some((entry) => entry.message === 'logging-off'),
    false,
    'a save that disables logging keeps the logger silent',
  );
});

test('a language settings change takes effect without reload', async () => {
  freshStorage();
  clearManagerGlobals();
  resetPage('/language');
  configureLocale('en');

  const { init: freshInit } = await import('../src/app.js?case=language');
  freshInit();

  globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify({ language: 'ru' }));
  emit('settings:language', 'ru');

  try {
    assert.equal(getLocale(), 'ru');
    assert.equal(t('menu.share'), TRANSLATIONS.ru['menu.share']);
  } finally {
    configureLocale('en');
  }
});

test('navigation closes the share menu, preview modal and settings panel', async () => {
  freshStorage();
  clearManagerGlobals();
  resetPage(
    `${KNOWN_PATH_PREFIX}/1`,
    '<main><article><div class="actions"></div></article></main>',
  );
  initSettingsFeature();

  const { init: freshInit } = await import('../src/app.js?case=navigation');
  freshInit();

  openSettings();
  openPreviewModal({ blob: new Blob(['x']), filename: 'preview.png' });
  openSharePreview({ title: 'Preview', text: 'What will be sent' });
  const anchor = document.createElement('button');
  document.body.appendChild(anchor);
  openShareMenu({
    anchor,
    items: [{ id: 'one', label: 'One', onSelect() {} }],
    theme: null,
  });

  assert.ok(document.querySelector('.sst-panel'), 'panel is open');
  assert.ok(document.querySelector('.sst-preview'), 'preview modal is open');
  assert.ok(document.querySelector('.sst-shareview'), 'share preview is open');
  assert.ok(document.querySelector('.sst-menu'), 'menu is open');

  window.history.pushState({}, '', '/after-navigation');

  assert.equal(document.querySelector('.sst-panel'), null, 'panel closed');
  assert.equal(document.querySelector('.sst-preview'), null, 'preview modal closed');
  assert.equal(document.querySelector('.sst-shareview'), null, 'share preview closed');
  assert.equal(document.querySelector('.sst-menu'), null, 'menu closed');

  // The exported reset behaves the same when called directly.
  resetOverlaysOnNavigation();
  assert.equal(closeSettingsPanel(), undefined);
});

test('init called twice registers the menu commands once', async () => {
  freshStorage();
  resetPage('/unsupported-twice');

  let registrations = 0;
  globalThis.GM_registerMenuCommand = () => {
    registrations += 1;
  };

  try {
    const { init: freshInit } = await import('../src/app.js?case=idempotent');
    freshInit();
    freshInit();

    // One settings entry plus one diagnose entry, not four.
    assert.equal(registrations, 2);
  } finally {
    delete globalThis.GM_registerMenuCommand;
  }
});

test('the exported init is idempotent on the default instance', () => {
  freshStorage();
  resetPage('/unsupported-default');
  assert.doesNotThrow(() => init());
  assert.doesNotThrow(() => init());
  // Clear anything the default boot may have opened.
  closeShareMenu();
  closePreviewModal();
  closeSettingsPanel();
});

test('an all-hidden menu shows menu.allHidden and opens nothing', async () => {
  freshStorage();
  clearManagerGlobals();
  resetPage(
    `${KNOWN_PATH_PREFIX}/hidden`,
    '<main><article><p>Post text</p><div class="actions"></div></article></main>',
  );
  registerSite(fakeTwitter);
  globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    share: {
      actions: {
        linkText: false, linkOnly: false, screenshot: false, image: false,
        copyLink: false, copyText: false, settings: false, about: false,
      },
    },
  }));

  try {
    const { init: freshInit } = await import('../src/app.js?case=all-hidden');
    freshInit();
    applyShareButtonSettings();

    const button = document.querySelector('.sst-share-btn');
    assert.ok(button, 'the share button mounts even with an empty menu');
    button.click();

    assert.equal(document.querySelector('.sst-menu'), null);
    const toast = document.querySelector('.sst-toast');
    assert.ok(toast, 'the user is told why nothing opened');
    assert.equal(
      toast.querySelector('.sst-toast__title').textContent,
      t('menu.allHidden'),
    );
  } finally {
    for (const close of document.querySelectorAll('.sst-toast__close')) close.click();
    closeShareMenu();
  }
});

test('enabled but content-gated items show menu.nothingAvailable', async () => {
  freshStorage();
  clearManagerGlobals();
  resetPage(
    `${KNOWN_PATH_PREFIX}/nothing`,
    '<main><article><p>Post text</p><div class="actions"></div></article></main>',
  );
  registerSite(fakeTwitter);
  globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    share: {
      actions: {
        linkText: false, linkOnly: false, copyLink: false,
        screenshot: false, settings: false, about: false,
      },
    },
  }));

  const originalText = fakeTwitter.getText;
  fakeTwitter.getText = () => '   ';
  fakeTwitter.getMedia = () => [];
  try {
    const { init: freshInit } = await import('../src/app.js?case=nothing-available');
    freshInit();
    applyShareButtonSettings();

    const button = document.querySelector('.sst-share-btn');
    assert.ok(button);
    button.click();

    assert.equal(document.querySelector('.sst-menu'), null);
    assert.equal(
      document.querySelector('.sst-toast__title').textContent,
      t('menu.nothingAvailable'),
    );
  } finally {
    fakeTwitter.getText = originalText;
    fakeTwitter.getMedia = () => [];
    for (const close of document.querySelectorAll('.sst-toast__close')) close.click();
    closeShareMenu();
  }
});

test('the keyboard shortcut opens the centered menu for the middle post', async () => {
  freshStorage();
  clearManagerGlobals();
  closeShareMenu();
  resetPage(
    `${KNOWN_PATH_PREFIX}/hotkey`,
    '<main><article id="active"><p>Post text</p><div class="actions"></div></article></main>',
  );
  registerSite(fakeTwitter);
  globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    hotkey: { enabled: true, combo: 'ctrl+s' },
  }));

  const post = document.getElementById('active');
  const centerY = window.innerHeight / 2;
  post.getBoundingClientRect = () => ({
    top: centerY - 100,
    left: 0,
    right: window.innerWidth,
    bottom: centerY + 100,
    width: window.innerWidth,
    height: 200,
    toJSON() {},
  });

  const { init: freshInit } = await import('../src/app.js?case=hotkey');
  freshInit();

  document.dispatchEvent(new window.KeyboardEvent('keydown', {
    key: 's',
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  }));

  const menu = document.querySelector('.sst-menu');
  assert.ok(menu, 'the shortcut opens the menu');
  assert.equal(menu.classList.contains('sst-menu--center'), true, 'the menu is centered');
  assert.ok(document.querySelector('.sst-post-dim'), 'the middle post is isolated by the dim layer');
  assert.equal(post.hasAttribute('class'), false, 'no outline class is stamped on the post');
  assert.ok(menu.querySelector('.sst-menu__key'), 'the rows carry digit shortcuts');

  closeShareMenu();
  assert.equal(document.querySelector('.sst-post-dim'), null,
    'closing the menu lifts the dim layer');
});

test('in a feed the shortcut opens the menu beside the active post', async () => {
  freshStorage();
  clearManagerGlobals();
  closeShareMenu();
  resetPage(
    `${KNOWN_PATH_PREFIX}/feed`,
    '<main>'
      + '<article id="first"><p>First</p><div class="actions"></div></article>'
      + '<article id="active"><p>Post text</p><div class="actions"></div></article>'
      + '</main>',
  );
  registerSite(fakeTwitter);
  globalThis.localStorage.setItem(SETTINGS_KEY, JSON.stringify({
    hotkey: { enabled: true, combo: 'ctrl+s' },
  }));

  document.getElementById('first').getBoundingClientRect = () => ({
    top: 0,
    left: 0,
    right: window.innerWidth,
    bottom: 120,
    width: window.innerWidth,
    height: 120,
    toJSON() {},
  });
  const post = document.getElementById('active');
  const centerY = window.innerHeight / 2;
  post.getBoundingClientRect = () => ({
    top: centerY - 100,
    left: 40,
    right: 640,
    bottom: centerY + 100,
    width: 600,
    height: 200,
    toJSON() {},
  });

  const { init: freshInit } = await import('../src/app.js?case=hotkeyFeed');
  freshInit();

  document.dispatchEvent(new window.KeyboardEvent('keydown', {
    key: 's',
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  }));

  const menu = document.querySelector('.sst-menu');
  assert.ok(menu, 'the shortcut opens the menu');
  assert.equal(menu.classList.contains('sst-menu--post'), true,
    'the menu is placed against the post, not the viewport center');
  assert.equal(menu.classList.contains('sst-menu--center'), false);
  const dim = document.querySelector('.sst-post-dim');
  assert.ok(dim, 'everything around the active post is dimmed');
  assert.equal(dim.getAttribute('aria-hidden'), 'true');
  assert.match(dim.style.clipPath, /evenodd/, 'the dim layer keeps a cut-out for the post');
  assert.equal(post.hasAttribute('class'), false,
    'the post is left untouched — only the scrim marks it');
  assert.equal(post.getAttribute('aria-expanded'), null,
    'the highlighted post is not turned into a menu button');

  closeShareMenu();
  assert.equal(document.querySelector('.sst-post-dim'), null,
    'closing the menu lifts the dim layer');
});
