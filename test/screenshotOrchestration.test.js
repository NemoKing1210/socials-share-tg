import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { capturePost } from '../src/features/screenshot/capture.js';
import {
  copyPostImage,
  copyPostScreenshot,
  initScreenshotFeature,
  previewPostImage,
  previewPostScreenshot,
  screenshotDeps,
} from '../src/features/screenshot/index.js';
import { buildMenuItems, registerScreenshotActions } from '../src/features/share/actions.js';
import { t } from '../src/i18n/index.js';

/** A tiny, valid base64 data URL for the real `capturePost` path. */
const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/** Snapshot of the production seam, restored after every test. */
const ORIGINAL_DEPS = { ...screenshotDeps };

/** @param {object} [settings] */
function stubSettings(settings = {}) {
  globalThis.localStorage = {
    getItem: (key) => (key === 'sst_settings_v1' ? JSON.stringify(settings) : null),
    setItem() {},
    removeItem() {},
  };
}

function restoreSettings() {
  delete globalThis.localStorage;
}

/** An adapter shaped like the real site adapters. */
function makeAdapter(overrides = {}) {
  return {
    id: 'twitter',
    name: 'X (Twitter)',
    getUrl: () => 'https://x.com/a/status/1',
    getTitle: () => 'Hello title',
    getAuthor: () => ({ name: 'Ann', handle: '@ann' }),
    getText: () => 'Hello world',
    getMedia: () => [
      { src: 'https://x.com/a.jpg', alt: 'a', type: 'image' },
      { src: 'https://x.com/b.jpg', alt: 'b', type: 'image' },
    ],
    hideDuringCapture: ['.site-chrome'],
    ...overrides,
  };
}

/**
 * Replace the window's `Image` with one that resolves immediately; jsdom never
 * loads images by itself.
 *
 * @param {Window} window
 */
function installFakeImage(window) {
  class FakeImage {
    constructor() {
      this.naturalWidth = 100;
      this.naturalHeight = 100;
      this.width = 100;
      this.height = 100;
      this.onload = null;
      this.onerror = null;
      this._src = '';
    }

    get src() {
      return this._src;
    }

    set src(value) {
      this._src = value;
      setTimeout(() => {
        if (typeof this.onload === 'function') this.onload();
      }, 0);
    }

    decode() {
      return Promise.reject(new Error('fake-decode'));
    }
  }

  window.Image = FakeImage;
}

/**
 * Install a DOM, a settings stub and recording dependency stubs.
 *
 * `overrides` may be an object or a function that receives the harness parts,
 * so overrides can push into the shared `calls`/`toasts` arrays.
 *
 * @param {{ html?: string, url?: string, settings?: object, overrides?: object|Function }} [options]
 */
function harness(options = {}) {
  const {
    html = '<article id="post"></article>',
    url = 'https://x.com/a/status/1',
    settings = {},
    overrides = {},
  } = options;

  const env = installDom(html, { url });
  stubSettings(settings);
  const blob = new Blob(['png'], { type: 'image/png' });
  const calls = [];
  const toasts = [];
  const opened = [];
  const previews = [];
  const post = env.document.getElementById('post');

  const parts = { env, document: env.document, post, blob, calls, toasts, opened, previews };

  const base = {
    beginCapture: async () => {
      calls.push('begin');
      return () => calls.push('restore');
    },
    capture: async () => {
      calls.push('capture');
      return { blob, width: 800, height: 600, scale: 2 };
    },
    writePng: async (value) => {
      calls.push('writePng');
      await value;
    },
    openPreviewModal: (value) => {
      calls.push('preview');
      previews.push(value);
    },
    showToast: (value) => {
      calls.push('toast');
      toasts.push(value);
      return {};
    },
    openShare: (value) => {
      calls.push('openShare');
      opened.push(value);
      return true;
    },
    closeMenu: () => calls.push('closeMenu'),
    fetchImage: async () => PNG_DATA_URL,
    loadImage: async () => ({ naturalWidth: 100, naturalHeight: 100 }),
    fitCanvas: () => ({ width: 100, height: 100 }),
    canvasToBlob: async () => blob,
    proxy: async () => PNG_DATA_URL,
    writeText: async () => {},
  };

  const extra = typeof overrides === 'function' ? overrides(parts) : overrides;
  Object.assign(screenshotDeps, base, extra);

  parts.cleanup = () => {
    Object.assign(screenshotDeps, ORIGINAL_DEPS);
    restoreSettings();
    env.cleanup();
  };
  return parts;
}

/** @param {{ document: Document }} h */
function assertNotBusy(h) {
  assert.equal(
    h.document.documentElement.classList.contains('sst-busy'),
    false,
    'html.sst-busy must be removed on every path',
  );
}

test('success copies through a pending promise and only opens Telegram from the toast action', async () => {
  const h = harness({
    overrides: (parts) => ({
      writePng: async (value) => {
        parts.calls.push('writePng');
        assert.equal(typeof value.then, 'function', 'writePng receives a pending promise');
        const blob = await value;
        assert.equal(blob, parts.blob);
        assert.equal(blob.type, 'image/png');
      },
    }),
  });
  const originalOpen = h.env.window.open;
  const windowOpen = [];
  h.env.window.open = (...args) => {
    windowOpen.push(args);
    return {};
  };

  try {
    await copyPostScreenshot({ adapter: makeAdapter(), post: h.post });

    assertNotBusy(h);
    assert.ok(h.calls.includes('closeMenu'), 'the share menu is closed');
    assert.ok(h.calls.includes('writePng'));
    assert.ok(!h.calls.includes('preview'), 'a successful copy needs no fallback');

    const toast = h.toasts.find((value) => value.title === t('toast.screenshotCopied'));
    assert.ok(toast, 'the success toast is shown');
    assert.equal(toast.type, 'success');
    assert.equal(toast.duration, 0, 'the toast stays until dismissed');
    assert.equal(toast.key, 'sst-shot');
    assert.equal(toast.actions.length, 1);

    const [action] = toast.actions;
    assert.equal(action.label, t('toast.openTelegramAction'));
    assert.equal(action.tone, 'primary');

    assert.equal(h.opened.length, 0, 'nothing opens Telegram automatically');
    assert.equal(windowOpen.length, 0, 'window.open is not called');

    await action.onClick();
    assert.equal(h.opened.length, 1);
    assert.equal(h.opened[0].url, 'https://x.com/a/status/1');
    assert.equal(h.opened[0].target, 'web');

    assert.ok(
      h.calls.indexOf('writePng') < h.calls.indexOf('openShare'),
      'the clipboard is written before any Telegram interaction',
    );
  } finally {
    h.env.window.open = originalOpen;
    h.cleanup();
  }
});

test('passes the adapter hide selectors and settings to beginCapture', async () => {
  let beginOptions = null;
  let captureOptions = null;
  const h = harness({
    overrides: () => ({
      beginCapture: async (post, options) => {
        beginOptions = options;
        return () => {};
      },
      capture: async (post, options) => {
        captureOptions = options;
        return { blob: h.blob, width: 800, height: 600, scale: 2 };
      },
    }),
  });

  try {
    await copyPostScreenshot({ adapter: makeAdapter(), post: h.post });

    assert.deepEqual(beginOptions.hideSelectors, ['.site-chrome']);
    assert.equal(beginOptions.caption, null);
    assert.equal(beginOptions.waitForImagesMs, 3000);

    assert.equal(captureOptions.scale, 2);
    assert.equal(captureOptions.maxWidth, 2160);
    assert.equal(captureOptions.maxHeight, 4000);
    assert.equal(captureOptions.background, '#fff');
    assert.deepEqual(captureOptions.hideSelectors, ['.site-chrome']);
  } finally {
    h.cleanup();
  }
});

test('source caption and disabled chrome hiding are honoured', async () => {
  let beginOptions = null;
  const h = harness({
    settings: { screenshot: { sourceCaption: true, hideSiteChrome: false } },
    overrides: () => ({
      beginCapture: async (post, options) => {
        beginOptions = options;
        return () => {};
      },
    }),
  });

  try {
    await copyPostScreenshot({ adapter: makeAdapter(), post: h.post });

    assert.deepEqual(beginOptions.hideSelectors, []);
    assert.deepEqual(beginOptions.caption, {
      site: 'X (Twitter)',
      url: 'https://x.com/a/status/1',
    });
  } finally {
    h.cleanup();
  }
});

test('a clipboard rejection opens the preview modal with the captured blob', async () => {
  const h = harness({
    overrides: () => ({
      writePng: async () => {
        throw new Error('clipboard-denied');
      },
    }),
  });

  try {
    await copyPostScreenshot({ adapter: makeAdapter(), post: h.post });

    assertNotBusy(h);
    assert.equal(h.previews.length, 1, 'the fallback modal is shown');
    assert.equal(h.previews[0].blob, h.blob);
    assert.equal(h.previews[0].filename, 'post.png');
    assert.equal(typeof h.previews[0].onCopy, 'function');
    assert.ok(
      !h.toasts.some((value) => value.title === t('toast.captureFailed')),
      'a blob exists, so this is not a capture failure',
    );
  } finally {
    h.cleanup();
  }
});

test('copyPostImage reports missing media and does nothing else', async () => {
  const h = harness();

  try {
    await copyPostImage({
      adapter: makeAdapter({ getMedia: () => [] }),
      post: h.post,
    });

    assertNotBusy(h);
    assert.equal(h.toasts.length, 1);
    assert.equal(h.toasts[0].title, t('toast.noMedia'));
    assert.ok(!h.calls.includes('fetchImage'));
    assert.ok(!h.calls.includes('writePng'));
  } finally {
    h.cleanup();
  }
});

test('a failed image fetch offers a retry that runs the screenshot path', async () => {
  const h = harness({
    overrides: (parts) => ({
      fetchImage: async () => {
        parts.calls.push('fetchImage');
        throw new Error('image-load-failed');
      },
    }),
  });

  try {
    await copyPostImage({ adapter: makeAdapter(), post: h.post });

    assertNotBusy(h);
    const toast = h.toasts.find((value) => value.title === t('toast.imageFailed'));
    assert.ok(toast, 'the image failure toast is shown');
    assert.equal(toast.actions.length, 1);
    assert.equal(typeof toast.actions[0].onClick, 'function');

    await toast.actions[0].onClick();
    assert.ok(h.calls.includes('capture'), 'the retry captured the post instead');
    assert.ok(h.calls.includes('writePng'));
  } finally {
    h.cleanup();
  }
});

test('copyPostImage hands a pending thenable to the clipboard inside the gesture', async () => {
  let releaseFetch;
  const fetchGate = new Promise((resolve) => {
    releaseFetch = resolve;
  });
  let received = null;
  let resolvedBlob = null;
  let receivedWhileFetchPending = false;
  const h = harness({
    overrides: () => ({
      fetchImage: () => {
        h.calls.push('fetchImage');
        // Pending until the test releases it: if `writePng` gets the blob,
        // it was not called synchronously inside the click gesture.
        return fetchGate.then(() => PNG_DATA_URL);
      },
      writePng: async (value) => {
        h.calls.push('writePng');
        received = value;
        receivedWhileFetchPending = true;
        resolvedBlob = await value;
      },
    }),
  });

  try {
    const running = copyPostImage({ adapter: makeAdapter(), post: h.post });

    // No await has resolved yet, so this proves the write was issued
    // synchronously with a thenable rather than with a finished blob.
    assert.equal(h.calls.includes('writePng'), true, 'writePng is called synchronously');
    assert.ok(received, 'writePng received a value');
    assert.equal(typeof received.then, 'function', 'writePng receives a thenable');
    assert.notEqual(received, h.blob, 'the clipboard does not receive the resolved blob');
    assert.equal(receivedWhileFetchPending, true);

    releaseFetch();
    await running;

    assert.equal(resolvedBlob, h.blob, 'the thenable resolves to the image blob');
    assertNotBusy(h);
    assert.ok(!h.calls.includes('begin'));
    assert.ok(!h.calls.includes('capture'));

    const toast = h.toasts.find(
      (value) => value.title === t('toast.imageCopied', { index: 1, total: 2 }),
    );
    assert.ok(toast, 'the image-copied toast uses index 1 and the media count');
    assert.equal(toast.actions.length, 1);
    assert.equal(toast.actions[0].label, t('toast.openTelegramAction'));

    await toast.actions[0].onClick();
    assert.equal(h.opened.length, 1);
    assert.equal(h.opened[0].url, 'https://x.com/a/status/1');
  } finally {
    releaseFetch();
    h.cleanup();
  }
});

test('a clipboard rejection on the image path opens the preview modal', async () => {
  const h = harness({
    overrides: () => ({
      writePng: async () => {
        throw new Error('clipboard-denied');
      },
    }),
  });

  try {
    await copyPostImage({ adapter: makeAdapter(), post: h.post });

    assertNotBusy(h);
    assert.equal(h.previews.length, 1);
    assert.equal(h.previews[0].blob, h.blob);
    assert.equal(typeof h.previews[0].onCopy, 'function');
  } finally {
    h.cleanup();
  }
});

test('a capture failure with no blob shows both copy actions and never passes null to the modal', async () => {
  const h = harness({
    overrides: () => ({
      capture: async () => {
        throw Object.assign(new Error('capture-failed'), { code: 'capture-failed' });
      },
      writePng: async () => {
        throw new Error('clipboard-unsupported');
      },
    }),
  });

  try {
    await copyPostScreenshot({ adapter: makeAdapter(), post: h.post });

    assertNotBusy(h);
    assert.equal(h.previews.length, 0, 'the modal is not opened without a blob');
    const toast = h.toasts.find((value) => value.title === t('toast.captureFailed'));
    assert.ok(toast, 'the capture failure toast is shown');
    assert.equal(toast.type, 'error');
    assert.deepEqual(
      toast.actions.map((action) => action.label),
      [t('menu.copyLink'), t('menu.copyText')],
    );
    assert.ok(toast.actions.every((action) => typeof action.onClick === 'function'));
  } finally {
    h.cleanup();
  }
});

test('a blocked cross-origin image still lets the capture and copy complete', async () => {
  const env = installDom('<article id="post"></article>', { url: 'https://x.com/a/status/1' });
  installFakeImage(env.window);
  stubSettings();
  const post = env.document.getElementById('post');
  const calls = [];
  const toasts = [];
  const fetched = [];
  let fetchImageCalls = 0;

  Object.assign(screenshotDeps, {
    beginCapture: async () => () => {},
    capture: (node, options) => capturePost(node, options, {
      toPng: async (target, captureOptions) => {
        fetched.push(await captureOptions.fetchFn('https://cdn.test/blocked.jpg'));
        return PNG_DATA_URL;
      },
      fetchImage: async () => {
        fetchImageCalls += 1;
        throw new Error('proxy-failed');
      },
    }),
    writePng: async (value) => {
      calls.push('writePng');
      await value;
    },
    openPreviewModal: () => calls.push('preview'),
    showToast: (value) => {
      toasts.push(value);
      return {};
    },
    openShare: () => true,
    closeMenu: () => {},
    setCaptureBusy: (on) => {
      env.document.documentElement.classList.toggle('sst-busy', Boolean(on));
    },
  });

  try {
    await copyPostScreenshot({ adapter: makeAdapter(), post });

    assert.deepEqual(fetched, [''], 'the failed image resolves to an empty string');
    assert.equal(fetchImageCalls, 1, 'the failed URL is fetched once per capture');
    assert.ok(calls.includes('writePng'));
    assert.equal(toasts.some((value) => value.title === t('toast.screenshotCopied')), true);
    assert.equal(env.document.documentElement.classList.contains('sst-busy'), false);
  } finally {
    Object.assign(screenshotDeps, ORIGINAL_DEPS);
    restoreSettings();
    env.cleanup();
  }
});

test('a post removed before the capture fails without writing anything', async () => {
  const h = harness();
  const originalOpen = h.env.window.open;
  const windowOpen = [];
  h.env.window.open = (...args) => {
    windowOpen.push(args);
    return {};
  };

  try {
    h.post.remove();
    await copyPostScreenshot({ adapter: makeAdapter(), post: h.post });

    assertNotBusy(h);
    assert.ok(!h.calls.includes('writePng'), 'no clipboard write for a detached post');
    assert.equal(windowOpen.length, 0);
    assert.equal(h.previews.length, 0);
    assert.ok(h.toasts.some((value) => value.title === t('toast.captureFailed')));
  } finally {
    h.env.window.open = originalOpen;
    h.cleanup();
  }
});

test('a post removed during the capture clears busy and never copies stale data', async () => {
  let captureCalled = false;
  const h = harness({
    overrides: (parts) => ({
      beginCapture: async () => {
        parts.calls.push('begin');
        parts.post.remove();
        return () => parts.calls.push('restore');
      },
      capture: async () => {
        captureCalled = true;
        return { blob: parts.blob, width: 800, height: 600, scale: 2 };
      },
      writePng: async (value) => {
        parts.calls.push('writePng');
        await value;
      },
    }),
  });

  try {
    await assert.doesNotReject(copyPostScreenshot({ adapter: makeAdapter(), post: h.post }));

    assertNotBusy(h);
    assert.equal(captureCalled, false, 'a post unmounted while preparing is not rasterised');
    assert.equal(h.previews.length, 0, 'the modal is not opened with a stale/null blob');
    assert.equal(h.opened.length, 0);
    assert.ok(
      !h.toasts.some((value) => value.title === t('toast.screenshotCopied')),
      'no success announcement for a stale capture',
    );
    assert.ok(h.toasts.some((value) => value.title === t('toast.captureFailed')));
    assert.ok(h.calls.includes('restore'), 'the prepare changes are restored');
  } finally {
    h.cleanup();
  }
});

test('initScreenshotFeature registers both handlers, idempotently', () => {
  registerScreenshotActions({});
  stubSettings();
  try {
    initScreenshotFeature();
    initScreenshotFeature();

    const ids = buildMenuItems({ adapter: makeAdapter(), post: null })
      .map((item) => (item ? item.id : null));
    assert.equal(ids.filter((id) => id === 'screenshot').length, 1);
    assert.equal(ids.filter((id) => id === 'image').length, 1);
    assert.ok(ids.indexOf('screenshot') > ids.indexOf('linkOnly'));
    assert.ok(ids.indexOf('image') < ids.indexOf('copyLink'));
  } finally {
    registerScreenshotActions({});
    restoreSettings();
  }
});

test('initScreenshotFeature registers the preview factories too', () => {
  registerScreenshotActions({});
  stubSettings();
  try {
    initScreenshotFeature();
    const items = buildMenuItems({ adapter: makeAdapter(), post: null });
    const screenshot = items.find((item) => item && item.id === 'screenshot');
    const image = items.find((item) => item && item.id === 'image');
    assert.equal(typeof screenshot.preview, 'function');
    assert.equal(typeof image.preview, 'function');
  } finally {
    registerScreenshotActions({});
    restoreSettings();
  }
});

test('previewPostScreenshot rasterises without touching the clipboard', async () => {
  const h = harness();

  try {
    const blob = await previewPostScreenshot({ adapter: makeAdapter(), post: h.post });

    assert.equal(blob, h.blob, 'the captured blob is returned');
    assertNotBusy(h);
    assert.ok(h.calls.includes('begin'));
    assert.ok(h.calls.includes('capture'));
    assert.ok(h.calls.includes('restore'), 'the page is restored');
    assert.ok(!h.calls.includes('writePng'), 'previewing never writes the clipboard');
    assert.ok(!h.calls.includes('closeMenu'), 'previewing never closes the menu itself');
    assert.equal(h.previews.length, 0, 'the preview factory does not open the fallback modal');
  } finally {
    h.cleanup();
  }
});

test('previewPostScreenshot restores the page and rejects for a detached post', async () => {
  const h = harness();
  h.post.remove();

  try {
    await assert.rejects(() => previewPostScreenshot({ adapter: makeAdapter(), post: h.post }));
    assertNotBusy(h);
    assert.ok(!h.calls.includes('writePng'));
  } finally {
    h.cleanup();
  }
});

test('previewPostImage fetches and encodes the first image without writing', async () => {
  const h = harness({
    overrides: (parts) => ({
      fetchImage: async (url) => {
        parts.calls.push('fetchImage');
        return PNG_DATA_URL;
      },
    }),
  });

  try {
    const blob = await previewPostImage({ adapter: makeAdapter(), post: h.post });
    assert.equal(blob, h.blob);
    assert.ok(h.calls.includes('fetchImage'));
    assert.ok(!h.calls.includes('writePng'), 'previewing never writes the clipboard');
    assert.equal(h.previews.length, 0);
  } finally {
    h.cleanup();
  }
});

test('previewPostImage rejects when the post has no media', async () => {
  const h = harness();

  try {
    await assert.rejects(
      () => previewPostImage({ adapter: makeAdapter({ getMedia: () => [] }), post: h.post }),
      (error) => error && error.code === 'no-media',
    );
    assert.ok(!h.calls.includes('fetchImage'));
  } finally {
    h.cleanup();
  }
});
