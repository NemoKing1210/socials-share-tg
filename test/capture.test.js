import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { capturePost } from '../src/features/screenshot/capture.js';

/** A tiny, valid base64 data URL — `dataUrlToBlob` only decodes it. */
const PNG_DATA_URL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/**
 * Replace the window's `Image` with one that resolves immediately, since jsdom
 * never loads images by itself. `width`/`height` feed `naturalWidth`/`Height`.
 *
 * @param {Window} window
 * @param {{ width?: number, height?: number }} [size]
 */
function installFakeImage(window, { width = 100, height = 100 } = {}) {
  class FakeImage {
    constructor() {
      this.naturalWidth = 0;
      this.naturalHeight = 0;
      this.width = 0;
      this.height = 0;
      this.onload = null;
      this.onerror = null;
      this._src = '';
    }

    get src() {
      return this._src;
    }

    set src(value) {
      this._src = value;
      this.naturalWidth = width;
      this.naturalHeight = height;
      this.width = width;
      this.height = height;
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
 * Set `post.offsetWidth` (jsdom has no layout).
 *
 * @param {Element|object} post
 * @param {number} width
 */
function setOffsetWidth(post, width) {
  Object.defineProperty(post, 'offsetWidth', {
    value: width,
    configurable: true,
  });
}

test('calls toPng with clamped scale, white background, filter and fetchFn', async () => {
  const env = installDom();
  installFakeImage(env.window, { width: 100, height: 100 });
  try {
    const post = env.document.createElement('article');
    setOffsetWidth(post, 800);

    let receivedNode = null;
    let receivedOptions = null;
    const result = await capturePost(
      post,
      { scale: 2, maxWidth: 2160, maxHeight: 4000, background: '#fff' },
      {
        toPng: async (node, options) => {
          receivedNode = node;
          receivedOptions = options;
          return PNG_DATA_URL;
        },
      },
    );

    assert.equal(receivedNode, post);
    assert.equal(receivedOptions.scale, 2);
    assert.equal(receivedOptions.backgroundColor, '#fff');
    assert.equal(typeof receivedOptions.filter, 'function');
    assert.equal(typeof receivedOptions.fetchFn, 'function');
    assert.equal(receivedOptions.fetch, undefined, 'fetchFn is the image loader, not fetch init');

    assert.equal(result.scale, 2);
    assert.ok(result.blob instanceof env.window.Blob);
    assert.equal(result.blob.type, 'image/png');
    assert.equal(result.width, 100);
    assert.equal(result.height, 100);
  } finally {
    env.cleanup();
  }
});

test('scale is clamped so scale * offsetWidth stays within maxWidth', async () => {
  const env = installDom();
  installFakeImage(env.window);
  try {
    const cases = [
      [800, 2],
      [1500, 1.44],
      [1400, 1.54],
      [0, 1],
    ];

    for (const [width, expected] of cases) {
      const post = env.document.createElement('article');
      setOffsetWidth(post, width);

      let captured = null;
      await capturePost(post, { scale: 2, maxWidth: 2160, maxHeight: 4000 }, {
        toPng: async (node, options) => {
          captured = options;
          return PNG_DATA_URL;
        },
      });

      assert.equal(captured.scale, expected, `offsetWidth ${width} should yield scale ${expected}`);
    }
  } finally {
    env.cleanup();
  }
});

test('filter skips our UI, hide selectors, video, iframe and canvas', async () => {
  const env = installDom(`
    <article id="post">
      <div class="sst-toast"><span id="inside-own-ui"></span></div>
      <div id="chrome" class="site-chrome"></div>
      <video id="video"></video>
      <iframe id="iframe"></iframe>
      <canvas id="canvas"></canvas>
      <img id="image" src="https://cdn.test/a.png">
      <p id="text">body</p>
      <span id="plain">plain</span>
    </article>
  `);
  installFakeImage(env.window);
  try {
    const post = env.document.getElementById('post');
    setOffsetWidth(post, 800);

    let filter = null;
    await capturePost(post, {
      scale: 2,
      maxWidth: 2160,
      maxHeight: 4000,
      hideSelectors: ['.site-chrome'],
    }, {
      toPng: async (node, options) => {
        filter = options.filter;
        return PNG_DATA_URL;
      },
    });

    const byId = (id) => env.document.getElementById(id);
    assert.equal(filter(env.document.createTextNode('text')), true, 'non-elements are kept');
    assert.equal(filter(byId('plain')), true);
    assert.equal(filter(byId('image')), true);
    assert.equal(filter(byId('text')), true);

    assert.equal(filter(byId('inside-own-ui')), false, 'descendants of our UI are skipped');
    assert.equal(filter(env.document.querySelector('.sst-toast')), false);
    assert.equal(filter(byId('chrome')), false);
    assert.equal(filter(byId('video')), false);
    assert.equal(filter(byId('iframe')), false);
    assert.equal(filter(byId('canvas')), false);

    assert.doesNotThrow(() => filter({ nodeType: 1, tagName: 'DIV', closest() { throw new Error('x'); }, matches() { throw new Error('x'); } }));
  } finally {
    env.cleanup();
  }
});

test('a busy html does not hide the post from the capture filter', async () => {
  const env = installDom(`
    <article id="post">
      <p id="text">body</p>
      <img id="image" src="https://cdn.test/a.png">
      <button id="share-btn" class="sst-share-btn">share</button>
    </article>
  `);
  installFakeImage(env.window);
  try {
    env.document.documentElement.classList.add('sst-busy');
    const post = env.document.getElementById('post');
    setOffsetWidth(post, 800);
    const byId = (id) => env.document.getElementById(id);
    const seen = new Map();
    let filter = null;

    await capturePost(post, { scale: 2, maxWidth: 2160, maxHeight: 4000 }, {
      toPng: async (node, options) => {
        filter = options.filter;
        const walk = (element) => {
          seen.set(element.id || element.tagName, options.filter(element));
          for (const child of element.children) walk(child);
        };
        walk(node);
        return PNG_DATA_URL;
      },
    });

    assert.equal(seen.get('post'), true, 'the capture root is never our UI');
    assert.equal(seen.get('text'), true, 'post text survives html.sst-busy');
    assert.equal(seen.get('image'), true, 'post image survives html.sst-busy');
    assert.equal(seen.get('share-btn'), false, 'our share button is still filtered');
    assert.equal(
      filter(env.document.documentElement),
      true,
      'html itself is never filtered',
    );
    assert.equal(filter(byId('text')), true);
  } finally {
    env.cleanup();
  }
});

test('the source caption survives the capture filter while our toast does not', async () => {
  const env = installDom(`
    <article id="post">
      <div id="caption" class="sst-capture-caption">Source</div>
      <div id="hidden" class="sst-capture-hide">chrome</div>
      <div id="toast" class="sst-toast">Copied</div>
    </article>
  `);
  installFakeImage(env.window);
  try {
    const post = env.document.getElementById('post');
    setOffsetWidth(post, 800);
    let filter = null;

    await capturePost(post, { scale: 2, maxWidth: 2160, maxHeight: 4000 }, {
      toPng: async (node, options) => {
        filter = options.filter;
        return PNG_DATA_URL;
      },
    });

    const byId = (id) => env.document.getElementById(id);
    assert.equal(filter(byId('caption')), true, 'the source caption is visible content');
    assert.equal(filter(byId('hidden')), true, 'the hide class is a capture mechanism');
    assert.equal(filter(byId('toast')), false, 'our toast is still our UI');
  } finally {
    env.cleanup();
  }
});

test('toPng rejection surfaces as capture-failed', async () => {
  const env = installDom();
  installFakeImage(env.window);
  try {
    const post = env.document.createElement('article');
    setOffsetWidth(post, 800);

    await assert.rejects(
      capturePost(post, { scale: 2 }, {
        toPng: async () => {
          throw new Error('rasteriser exploded');
        },
      }),
      (error) => {
        assert.equal(error instanceof Error, true);
        assert.equal(error.message, 'capture-failed');
        assert.equal(error.code, 'capture-failed');
        return true;
      },
    );
  } finally {
    env.cleanup();
  }
});

test('a failed proxied image does not fail the capture', async () => {
  const env = installDom();
  installFakeImage(env.window);
  try {
    const post = env.document.createElement('article');
    setOffsetWidth(post, 800);
    const requested = [];

    const result = await capturePost(post, { scale: 2, maxWidth: 2160, maxHeight: 4000 }, {
      toPng: async (node, options) => {
        const value = await options.fetchFn('https://cdn.test/blocked.jpg');
        requested.push(value);
        return PNG_DATA_URL;
      },
      fetchImage: async () => {
        throw new Error('proxy-failed');
      },
    });

    assert.deepEqual(requested, ['']);
    assert.ok(result.blob);
  } finally {
    env.cleanup();
  }
});

test('injects collected shadow CSS before capture and removes it afterwards', async () => {
  const env = installDom('<article id="post"></article>');
  installFakeImage(env.window);
  try {
    const post = env.document.getElementById('post');
    setOffsetWidth(post, 800);
    const shadow = post.attachShadow({ mode: 'open' });
    const style = env.document.createElement('style');
    style.textContent = '.shadow-only { color: red; }';
    shadow.appendChild(style);

    let seenDuringCapture = null;
    await capturePost(post, { scale: 2, maxWidth: 2160, maxHeight: 4000 }, {
      toPng: async () => {
        const injected = post.querySelector('style[data-sst-shadow]');
        seenDuringCapture = injected ? injected.textContent : null;
        return PNG_DATA_URL;
      },
    });

    assert.ok(seenDuringCapture, 'shadow CSS was injected for the capture');
    assert.match(seenDuringCapture, /shadow-only/);
    assert.equal(post.querySelector('style[data-sst-shadow]'), null, 'injection is cleaned up');
  } finally {
    env.cleanup();
  }
});

test('downscales to maxHeight through a canvas', async () => {
  const env = installDom();
  installFakeImage(env.window, { width: 500, height: 5000 });
  const proto = env.window.HTMLCanvasElement.prototype;
  const originalGetContext = proto.getContext;
  const originalToBlob = proto.toBlob;
  proto.getContext = () => null;
  proto.toBlob = function toBlob(callback, type = 'image/png') {
    callback(new env.window.Blob(['x'], { type }));
  };
  try {
    const post = env.document.createElement('article');
    setOffsetWidth(post, 500);

    const result = await capturePost(post, { scale: 1, maxWidth: 2160, maxHeight: 1000 }, {
      toPng: async () => PNG_DATA_URL,
    });

    assert.equal(result.width, 100);
    assert.equal(result.height, 1000);
  } finally {
    proto.getContext = originalGetContext;
    proto.toBlob = originalToBlob;
    env.cleanup();
  }
});
