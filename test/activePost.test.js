import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  collectPosts,
  findActivePost,
  pickActivePost,
} from '../src/features/shareHotkey/activePost.js';

/** A post-like object with a measured box. */
function boxed(rect, connected = true) {
  return {
    isConnected: connected,
    nodeType: 1,
    getBoundingClientRect: () => ({
      top: rect.top,
      left: rect.left,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.right - rect.left,
      height: rect.bottom - rect.top,
      toJSON() {},
    }),
  };
}

const viewport = { width: 1000, height: 800 };

test('picks the post whose center is nearest the viewport center', () => {
  const top = boxed({ top: 0, left: 0, right: 1000, bottom: 200 });
  const middle = boxed({ top: 300, left: 0, right: 1000, bottom: 500 });
  const bottom = boxed({ top: 620, left: 0, right: 1000, bottom: 780 });
  assert.equal(pickActivePost([top, middle, bottom], viewport), middle);
});

test('a tall post that covers the center beats a nearer sliver outside it', () => {
  // The tall post's own center is off-screen, but it is what the user sees in
  // the middle; a thin post just above the middle is not the active one.
  const tall = boxed({ top: -1000, left: 0, right: 1000, bottom: 1000 });
  const sliver = boxed({ top: 385, left: 0, right: 1000, bottom: 395 });
  assert.equal(pickActivePost([tall, sliver], viewport), tall);
});

test('ignores posts that are off-screen, detached or have no area', () => {
  const offscreen = boxed({ top: 900, left: 0, right: 1000, bottom: 1200 });
  const detached = boxed({ top: 300, left: 0, right: 1000, bottom: 500 }, false);
  const zero = boxed({ top: 300, left: 0, right: 300, bottom: 300 });
  assert.equal(pickActivePost([offscreen, detached, zero], viewport), null);
});

test('returns null when nothing can be measured', () => {
  assert.equal(pickActivePost([], viewport), null);
  assert.equal(pickActivePost(null, viewport), null);
  const broken = { getBoundingClientRect: () => { throw new Error('boom'); } };
  assert.equal(pickActivePost([broken], viewport), null);
});

test('findActivePost collects the adapter posts and picks the centered one', () => {
  const env = installDom('<main><article id="a"></article><article id="b"></article></main>');
  const { document, window } = env;
  try {
    const a = document.getElementById('a');
    const b = document.getElementById('b');
    a.getBoundingClientRect = () => ({
      top: 0, left: 0, right: 1000, bottom: 100, width: 1000, height: 100, toJSON() {},
    });
    b.getBoundingClientRect = () => ({
      top: 350, left: 0, right: 1000, bottom: 450, width: 1000, height: 100, toJSON() {},
    });
    const adapter = {
      containerSelector: 'main',
      findPosts: (root) => Array.from(root.querySelectorAll('article')),
    };
    const found = findActivePost(adapter, document, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
    assert.equal(found, b);
  } finally {
    env.cleanup();
  }
});

test('collectPosts gathers adapter posts once and drops detached nodes', () => {
  const env = installDom(
    '<main><article id="a"></article><article id="b"></article></main><article id="loose"></article>',
  );
  const { document } = env;
  try {
    const a = document.getElementById('a');
    const b = document.getElementById('b');
    const adapter = {
      containerSelector: 'main',
      // The same node twice: a feed can expose a post through two containers.
      findPosts: (root) => [...root.querySelectorAll('article'), ...root.querySelectorAll('article')],
    };
    assert.deepEqual(collectPosts(adapter, document), [a, b]);
    assert.deepEqual(collectPosts(null, document), []);
  } finally {
    env.cleanup();
  }
});

test('collectPosts is total when the adapter throws', () => {
  const env = installDom('<main><article></article></main>');
  try {
    const broken = {
      containerSelector: 'main',
      findPosts: () => { throw new Error('broken selector'); },
    };
    assert.deepEqual(collectPosts(broken, env.document), []);
  } finally {
    env.cleanup();
  }
});

test('findActivePost is total when the adapter throws', () => {
  const env = installDom('<main></main>');
  try {
    const adapter = {
      containerSelector: 'main',
      findPosts: () => { throw new Error('broken selector'); },
    };
    assert.doesNotThrow(() => findActivePost(adapter, env.document));
    assert.equal(findActivePost(adapter, env.document), null);
    assert.equal(findActivePost(null, env.document), null);
  } finally {
    env.cleanup();
  }
});
