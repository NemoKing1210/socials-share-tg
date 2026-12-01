import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { SITE_IDS } from '../src/core/constants.js';
import { t } from '../src/i18n/index.js';
import { listSites, registerSite } from '../src/sites/index.js';
import { initSettingsFeature, openSettings } from '../src/features/settings/index.js';
import { closeSettingsPanel } from '../src/features/settings/panel.js';
import { closePreviewModal, openPreviewModal } from '../src/ui/previewModal.js';
import { closeShareMenu, openShareMenu } from '../src/ui/shareMenu.js';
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

test('init on an unsupported page creates no UI and starts no observer', async () => {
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

  try {
    // A fresh module instance owns its own `booted` flag; adapters are shared.
    const { init: freshInit } = await import('../src/app.js?case=unsupported');
    freshInit();

    assert.equal(constructed, 0, 'no MutationObserver should be constructed');
    assert.equal(document.querySelector('[class*="sst-"], [id^="sst-"]'), null);
  } finally {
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
  const anchor = document.createElement('button');
  document.body.appendChild(anchor);
  openShareMenu({
    anchor,
    items: [{ id: 'one', label: 'One', onSelect() {} }],
    theme: null,
  });

  assert.ok(document.querySelector('.sst-panel'), 'panel is open');
  assert.ok(document.querySelector('.sst-preview'), 'preview modal is open');
  assert.ok(document.querySelector('.sst-menu'), 'menu is open');

  window.history.pushState({}, '', '/after-navigation');

  assert.equal(document.querySelector('.sst-panel'), null, 'panel closed');
  assert.equal(document.querySelector('.sst-preview'), null, 'preview modal closed');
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
