/**
 * Regression coverage for the capture target.
 *
 * The screenshot pipeline must rasterise the adapter's `getCaptureNode`, not
 * the raw post. On `youtube.com/watch` the post is the whole
 * `ytd-watch-flexy`, so capturing it pulled the "Up next" sidebar and dozens of
 * thumbnails through the image proxy until the capture timed out — the menu
 * then reported "Could not prepare the image".
 */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';

import '../src/sites/youtube.js';
import { getSiteById } from '../src/sites/index.js';
import {
  copyPostScreenshot,
  previewPostScreenshot,
  screenshotDeps,
} from '../src/features/screenshot/index.js';
import { loadFixture } from './helpers/fixtures.js';

const youtube = getSiteById('youtube');
const watchPage = loadFixture('youtube/watch');
after(() => watchPage.cleanup());

/** Snapshot of the production seam, restored after every test. */
const ORIGINAL_DEPS = { ...screenshotDeps };

/** Settings reads fall back cleanly; the stub keeps every test isolated. */
function stubStorage() {
  globalThis.localStorage = {
    getItem: () => null,
    setItem() {},
    removeItem() {},
  };
}

function restoreStorage() {
  delete globalThis.localStorage;
}

/**
 * Replace every collaborator the orchestration reads, recording the node each
 * one received.
 */
function harness() {
  stubStorage();
  const calls = [];
  const nodes = { begin: null, capture: null };
  const blob = new Blob(['png'], { type: 'image/png' });

  Object.assign(screenshotDeps, {
    beginCapture: async (node) => {
      calls.push('begin');
      nodes.begin = node;
      return () => calls.push('restore');
    },
    capture: async (node) => {
      calls.push('capture');
      nodes.capture = node;
      return { blob, width: 800, height: 600, scale: 2 };
    },
    writePng: async (value) => {
      calls.push('writePng');
      await value;
    },
    showToast: () => ({}),
    openPreviewModal: () => {},
    openShare: () => true,
    closeMenu: () => {},
  });

  return {
    blob,
    calls,
    nodes,
    cleanup: () => {
      Object.assign(screenshotDeps, ORIGINAL_DEPS);
      restoreStorage();
    },
  };
}

/** The fixture's watch container. */
function watchPost() {
  return youtube.findPosts(watchPage.document)[0];
}

/** A minimal adapter for the fallback cases. */
function makeAdapter(overrides = {}) {
  return {
    id: 'test',
    name: 'Test',
    getUrl: () => 'https://example.com/post/1',
    getTitle: () => 'Title',
    getAuthor: () => ({ name: '', handle: '' }),
    getText: () => 'Text',
    getMedia: () => [],
    hideDuringCapture: [],
    ...overrides,
  };
}

test('copying a YouTube screenshot captures the video card, not the whole watch page', async () => {
  const h = harness();
  try {
    const post = watchPost();
    const card = watchPage.document.querySelector('ytd-watch-metadata');

    await copyPostScreenshot({ adapter: youtube, post });

    assert.equal(h.nodes.begin, card, 'beginCapture receives the capture node');
    assert.equal(h.nodes.capture, card, 'capture rasterises the capture node');
    assert.equal(
      card.contains(watchPage.document.querySelector('#secondary')),
      false,
      'the recommendations sidebar is never part of the capture',
    );
    assert.equal(
      card.contains(watchPage.document.querySelector('#comments')),
      false,
      'the comments are never part of the capture',
    );
    assert.ok(h.calls.includes('writePng'), 'the capture still reaches the clipboard');
  } finally {
    h.cleanup();
  }
});

test('the preview eye captures the same node without touching the clipboard', async () => {
  const h = harness();
  try {
    const post = watchPost();
    const card = watchPage.document.querySelector('ytd-watch-metadata');

    const blob = await previewPostScreenshot({ adapter: youtube, post });

    assert.equal(blob, h.blob);
    assert.equal(h.nodes.begin, card);
    assert.equal(h.nodes.capture, card);
    assert.ok(!h.calls.includes('writePng'), 'previewing never writes the clipboard');
  } finally {
    h.cleanup();
  }
});

test('a null result falls back to the post', async () => {
  const h = harness();
  try {
    const post = watchPage.document.querySelector('#player');
    await previewPostScreenshot({
      adapter: makeAdapter({ getCaptureNode: () => null }),
      post,
    });

    assert.equal(h.nodes.begin, post);
    assert.equal(h.nodes.capture, post);
  } finally {
    h.cleanup();
  }
});

test('a throwing getCaptureNode falls back to the post', async () => {
  const h = harness();
  try {
    const post = watchPage.document.querySelector('#player');
    await previewPostScreenshot({
      adapter: makeAdapter({
        getCaptureNode() {
          throw new Error('hostile-getter');
        },
      }),
      post,
    });

    assert.equal(h.nodes.begin, post);
    assert.equal(h.nodes.capture, post);
  } finally {
    h.cleanup();
  }
});

test('a detached capture node falls back to the post', async () => {
  const h = harness();
  try {
    const post = watchPage.document.querySelector('#player');
    const detached = watchPage.document.createElement('div');
    await previewPostScreenshot({
      adapter: makeAdapter({ getCaptureNode: () => detached }),
      post,
    });

    assert.equal(h.nodes.begin, post);
    assert.equal(h.nodes.capture, post);
  } finally {
    h.cleanup();
  }
});

test('an adapter without getCaptureNode captures the post', async () => {
  const h = harness();
  try {
    const post = watchPage.document.querySelector('#player');
    await previewPostScreenshot({ adapter: makeAdapter(), post });

    assert.equal(h.nodes.begin, post);
    assert.equal(h.nodes.capture, post);
  } finally {
    h.cleanup();
  }
});
