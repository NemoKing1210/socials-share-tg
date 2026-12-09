import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { SETTINGS_KEY } from '../src/core/constants.js';
import { registerSite } from '../src/sites/index.js';
import { closeShareMenu } from '../src/ui/shareMenu.js';
import {
  clearActivePostHighlight,
} from '../src/features/shareHotkey/highlight.js';
import {
  handleHotkeyKeyDown,
  setHotkeyMenuOpener,
} from '../src/features/shareHotkey/index.js';

/** In-memory storage with one settings record. */
function installStorage(settings) {
  const store = new Map();
  store.set(SETTINGS_KEY, JSON.stringify(settings));
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
  return store;
}

const adapter = {
  id: 'twitter',
  name: 'Test',
  hosts: [],
  match: (loc) => loc?.pathname === '/feed',
  containerSelector: 'main',
  findPosts: (root) => Array.from(root.querySelectorAll('article')),
};

const POST_HTML = '<main><article id="post"></article></main>';

/** Give the article a box near the middle of the jsdom viewport. */
function measurePost(document) {
  const post = document.getElementById('post');
  const centerY = document.defaultView.innerHeight / 2;
  post.getBoundingClientRect = () => ({
    top: centerY - 100,
    left: 0,
    right: document.defaultView.innerWidth,
    bottom: centerY + 100,
    width: document.defaultView.innerWidth,
    height: 200,
    toJSON() {},
  });
  return post;
}

function setup({ hotkey = { enabled: true, combo: 'ctrl+s' }, html = POST_HTML } = {}) {
  const env = installDom(html, { url: 'https://example.com/feed' });
  installStorage({ enabled: true, hotkey });
  registerSite(adapter);
  const post = html.includes('id="post"') ? measurePost(env.document) : null;
  const opened = [];
  setHotkeyMenuOpener((...args) => {
    opened.push(args);
    return true;
  });
  return { ...env, post, opened };
}

/** Dispatch a real keydown on `target` and run the handler for it. */
function press(env, target, init) {
  let result = false;
  const run = (event) => {
    result = handleHotkeyKeyDown(event);
  };
  target.addEventListener('keydown', run);
  const event = new env.window.KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  target.removeEventListener('keydown', run);
  return { event, result };
}

const CTRL_S = { key: 's', ctrlKey: true };

test('Ctrl+S highlights the centered post and opens the menu', () => {
  const env = setup();
  try {
    const { event, result } = press(env, env.document.body, CTRL_S);

    assert.equal(result, true);
    assert.equal(event.defaultPrevented, true, 'the browser save dialog is suppressed');
    assert.ok(env.document.querySelector('.sst-post-dim'), 'the post is isolated by the dim layer');
    assert.equal(env.opened.length, 1);

    const [calledAdapter, calledPost, options] = env.opened[0];
    assert.equal(calledAdapter.id, 'twitter');
    assert.equal(calledPost, env.post);
    assert.equal(typeof options.onClose, 'function');
    assert.equal(options.returnFocus, env.document.body);
    assert.equal(options.placement, 'center', 'a lone post keeps the centered menu');
    options.onClose();
    assert.equal(env.document.querySelector('.sst-post-dim'), null);
  } finally {
    clearActivePostHighlight();
    closeShareMenu();
    env.cleanup();
  }
});

test('with several posts the menu opens beside the active one', () => {
  const env = setup({
    html: '<main><article id="post"></article><article id="other"></article></main>',
  });
  try {
    const { result } = press(env, env.document.body, CTRL_S);

    assert.equal(result, true);
    assert.equal(env.opened.length, 1);
    const [, calledPost, options] = env.opened[0];
    assert.equal(calledPost, env.post, 'the post nearest the middle is used');
    assert.equal(options.placement, 'post', 'the menu is placed against the post');
  } finally {
    clearActivePostHighlight();
    closeShareMenu();
    env.cleanup();
  }
});

test('the shortcut is ignored while the setting is off', () => {
  const env = setup({ hotkey: { enabled: false, combo: 'ctrl+s' } });
  try {
    const { event, result } = press(env, env.document.body, CTRL_S);
    assert.equal(result, false);
    assert.equal(event.defaultPrevented, false);
    assert.equal(env.opened.length, 0);
    assert.equal(env.document.querySelector('.sst-post-dim'), null);
  } finally {
    env.cleanup();
  }
});

test('a different combination is left to the page', () => {
  const env = setup();
  try {
    const { event, result } = press(env, env.document.body, { key: 's' });
    assert.equal(result, false);
    assert.equal(event.defaultPrevented, false);
    assert.equal(env.opened.length, 0);
  } finally {
    env.cleanup();
  }
});

test('typing in an input or contenteditable is never intercepted', () => {
  const env = setup({ html: '<main><article id="post"></article></main><input id="i" /><div id="ce" contenteditable="true"></div>' });
  try {
    const input = env.document.getElementById('i');
    const editable = env.document.getElementById('ce');
    assert.equal(press(env, input, CTRL_S).result, false);
    assert.equal(press(env, editable, CTRL_S).result, false);
    assert.equal(env.opened.length, 0);
  } finally {
    env.cleanup();
  }
});

test('no active post means no interception', () => {
  const env = setup({ html: '<main></main>' });
  try {
    const { event, result } = press(env, env.document.body, CTRL_S);
    assert.equal(result, false);
    assert.equal(event.defaultPrevented, false);
    assert.equal(env.opened.length, 0);
  } finally {
    env.cleanup();
  }
});

test('the shortcut stays quiet on a disabled site and with the settings dock open', () => {
  const env = setup();
  try {
    installStorage({ enabled: true, sites: { twitter: false }, hotkey: { enabled: true, combo: 'ctrl+s' } });
    assert.equal(press(env, env.document.body, CTRL_S).result, false);

    installStorage({ enabled: true, hotkey: { enabled: true, combo: 'ctrl+s' } });
    const dock = env.document.createElement('div');
    dock.className = 'sst-dock';
    env.document.body.appendChild(dock);
    assert.equal(press(env, env.document.body, CTRL_S).result, false);
    assert.equal(env.opened.length, 0);
    assert.equal(env.document.querySelector('.sst-post-dim'), null);
  } finally {
    clearActivePostHighlight();
    env.cleanup();
  }
});

test('a held key does not reopen the menu', () => {
  const env = setup();
  try {
    const { result } = press(env, env.document.body, { ...CTRL_S, repeat: true });
    assert.equal(result, false);
    assert.equal(env.opened.length, 0);
  } finally {
    env.cleanup();
  }
});

test('a menu opener that declines clears the highlight', () => {
  const env = setup();
  try {
    setHotkeyMenuOpener(() => false);
    const { result } = press(env, env.document.body, CTRL_S);
    assert.equal(result, true);
    assert.equal(env.document.querySelector('.sst-post-dim'), null);
  } finally {
    clearActivePostHighlight();
    env.cleanup();
  }
});
