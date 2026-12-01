import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { loadFixture } from './helpers/fixtures.js';
import { registerSite } from '../src/sites/index.js';
// Imported for its registration side effect: the fixture below is X markup.
import '../src/sites/twitter.js';
import { applyShareButtonSettings } from '../src/features/shareButton/index.js';
import { diagnosePage } from '../src/features/diagnostics/index.js';

/** Replace storage with an empty in-memory backend (default settings apply). */
function freshStorage() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

function clearManagerGlobals() {
  delete globalThis.GM_getValue;
  delete globalThis.GM_setValue;
  delete globalThis.GM_registerMenuCommand;
}

test('reports a resolved adapter with its containers, posts and mounted buttons', async () => {
  freshStorage();
  clearManagerGlobals();
  const env = loadFixture('twitter/permalink');

  try {
    applyShareButtonSettings();

    const report = await diagnosePage();
    assert.deepEqual(report, {
      siteId: 'twitter',
      containers: 1,
      posts: 1,
      mounted: 1,
    });
  } finally {
    env.cleanup();
  }
});

test('returns an empty report when no adapter resolves', async () => {
  freshStorage();
  clearManagerGlobals();
  const env = installDom('', { url: 'https://unknown.example/' });

  try {
    const report = await diagnosePage();
    assert.deepEqual(report, {
      siteId: '',
      containers: 0,
      posts: 0,
      mounted: 0,
    });
  } finally {
    env.cleanup();
  }
});

test('never throws when an adapter fails while counting posts', async () => {
  freshStorage();
  clearManagerGlobals();
  const env = installDom('<main></main>', { url: 'https://boom.example/' });

  try {
    registerSite({
      id: 'boom',
      name: 'Boom',
      hosts: ['boom.example'],
      containerSelector: 'main',
      findPosts: () => {
        throw new Error('findPosts exploded');
      },
    });

    let report = null;
    await assert.doesNotReject(async () => {
      report = await diagnosePage();
    });

    assert.equal(report.siteId, 'boom');
    assert.equal(report.containers, 1);
    assert.equal(report.posts, 0);
    assert.equal(typeof report.mounted, 'number');
  } finally {
    env.cleanup();
  }
});
