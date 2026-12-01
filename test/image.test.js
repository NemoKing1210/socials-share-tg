import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  dataUrlToBlob,
  blobToDataUrl,
  loadImage,
  fitCanvas,
  canvasToBlob,
} from '../src/utils/image.js';

/** Override a property, returning a restorer for the original descriptor. */
function override(target, name, value) {
  const original = Object.getOwnPropertyDescriptor(target, name);
  Object.defineProperty(target, name, {
    value,
    configurable: true,
    writable: true,
    enumerable: true,
  });
  return () => {
    if (original) Object.defineProperty(target, name, original);
    else delete target[name];
  };
}

/** A fake 2D context that records what `fitCanvas` asked it to do. */
function fakeContext() {
  return {
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low',
    drawImage(...args) {
      this.drawArgs = args;
    },
  };
}

test('dataUrlToBlob decodes the base64 payload with the declared type', () => {
  const { cleanup } = installDom();
  try {
    const blob = dataUrlToBlob('data:image/png;base64,AAAA');
    assert.equal(blob.size, 3);
    assert.equal(blob.type, 'image/png');
  } finally {
    cleanup();
  }
});

test('dataUrlToBlob defaults to application/octet-stream', () => {
  const { cleanup } = installDom();
  try {
    assert.equal(dataUrlToBlob('data:;base64,AAAA').type, 'application/octet-stream');
  } finally {
    cleanup();
  }
});

test('dataUrlToBlob throws on invalid input', () => {
  const { cleanup } = installDom();
  try {
    assert.throws(() => dataUrlToBlob('not-a-data-url'));
    assert.throws(() => dataUrlToBlob('data:image/png'));
    assert.throws(() => dataUrlToBlob(null));
    assert.throws(() => dataUrlToBlob('data:image/png;base64,***'));
  } finally {
    cleanup();
  }
});

test('blobToDataUrl round-trips through FileReader', async () => {
  const { cleanup } = installDom();
  try {
    const blob = dataUrlToBlob('data:image/png;base64,AAAA');
    const url = await blobToDataUrl(blob);
    assert.match(url, /^data:image\/png;base64,/);
    assert.equal(url.slice(url.indexOf(',') + 1), 'AAAA');
  } finally {
    cleanup();
  }
});

test('fitCanvas scales an oversized image down to the cap', () => {
  const { window, cleanup } = installDom();
  const context = fakeContext();
  const restore = override(window.HTMLCanvasElement.prototype, 'getContext', () => context);
  try {
    const image = { width: 4000, height: 2000, naturalWidth: 4000, naturalHeight: 2000 };
    const canvas = fitCanvas(image, { maxWidth: 2160 });
    assert.equal(canvas.width, 2160);
    assert.equal(canvas.height, 1080);
    assert.equal(context.imageSmoothingEnabled, true);
    assert.equal(context.imageSmoothingQuality, 'high');
    assert.deepEqual(context.drawArgs, [image, 0, 0, 2160, 1080]);
  } finally {
    restore();
    cleanup();
  }
});

test('fitCanvas keeps images below the cap at their natural size', () => {
  const { window, cleanup } = installDom();
  const context = fakeContext();
  const restore = override(window.HTMLCanvasElement.prototype, 'getContext', () => context);
  try {
    const image = { width: 100, height: 50, naturalWidth: 100, naturalHeight: 50 };
    const canvas = fitCanvas(image, { maxWidth: 2160, maxHeight: 2160 });
    assert.equal(canvas.width, 100);
    assert.equal(canvas.height, 50);
  } finally {
    restore();
    cleanup();
  }
});

test('fitCanvas ignores a zero or missing cap', () => {
  const { window, cleanup } = installDom();
  const context = fakeContext();
  const restore = override(window.HTMLCanvasElement.prototype, 'getContext', () => context);
  try {
    const image = { width: 100, height: 50 };
    assert.equal(fitCanvas(image, { maxWidth: 0, maxHeight: 0 }).width, 100);
    assert.equal(fitCanvas(image, {}).height, 50);
  } finally {
    restore();
    cleanup();
  }
});

test('canvasToBlob resolves the blob produced by toBlob', async () => {
  const blob = { marker: true };
  let seenType = null;
  const canvas = {
    toBlob(callback, type) {
      seenType = type;
      callback(blob);
    },
  };
  assert.equal(await canvasToBlob(canvas), blob);
  assert.equal(seenType, 'image/png');
});

test('canvasToBlob forwards a custom type', async () => {
  const canvas = {
    toBlob(callback, type) {
      callback({ type });
    },
  };
  const blob = await canvasToBlob(canvas, 'image/jpeg');
  assert.equal(blob.type, 'image/jpeg');
});

test('canvasToBlob rejects when toBlob yields null', async () => {
  const canvas = { toBlob(callback) { callback(null); } };
  await assert.rejects(canvasToBlob(canvas), /canvas-to-blob/);
});

test('loadImage resolves through decode()', async () => {
  const { window, cleanup } = installDom();
  class FakeImage {
    decode() {
      return Promise.resolve();
    }
  }
  const restore = override(window, 'Image', FakeImage);
  try {
    const image = await loadImage('https://img.test/a.png');
    assert.ok(image instanceof FakeImage);
  } finally {
    restore();
    cleanup();
  }
});

test('loadImage falls back to the load event when decode() rejects', async () => {
  const { window, cleanup } = installDom();
  class LoadImage {
    constructor() {
      this.onload = null;
      this.onerror = null;
    }

    decode() {
      return Promise.reject(new Error('decode failed'));
    }

    set src(value) {
      queueMicrotask(() => this.onload?.());
    }
  }
  const restore = override(window, 'Image', LoadImage);
  try {
    const image = await loadImage('https://img.test/a.png');
    assert.ok(image instanceof LoadImage);
  } finally {
    restore();
    cleanup();
  }
});

test('loadImage rejects on an error event', async () => {
  const { window, cleanup } = installDom();
  class BrokenImage {
    set src(value) {
      queueMicrotask(() => this.onerror());
    }
  }
  const restore = override(window, 'Image', BrokenImage);
  try {
    await assert.rejects(loadImage('https://img.test/a.png'), (error) => error instanceof Error);
  } finally {
    restore();
    cleanup();
  }
});

test('loadImage rejects after its ten second timeout', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { window, cleanup } = installDom();
  class SilentImage {
    constructor() {
      this.onload = null;
      this.onerror = null;
    }
  }
  const restore = override(window, 'Image', SilentImage);
  try {
    const pending = loadImage('https://img.test/a.png');
    t.mock.timers.tick(10000);
    await assert.rejects(pending, (error) => error.message === 'image-timeout');
  } finally {
    restore();
    cleanup();
    t.mock.timers.reset();
  }
});
