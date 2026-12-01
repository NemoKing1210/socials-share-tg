import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { fetchImageDataUrl, clearProxyCache } from '../src/features/screenshot/proxy.js';

/** Replace a global for the duration of a test and hand back a restorer. */
function setGlobal(name, value) {
  const original = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, {
    value,
    configurable: true,
    writable: true,
    enumerable: true,
  });
  return () => {
    if (original) Object.defineProperty(globalThis, name, original);
    else delete globalThis[name];
  };
}

const PNG_URL = 'https://cdn.test/a.png';
const OTHER_URL = 'https://cdn.test/b.png?token=secret';

test('fetchImageDataUrl resolves a data URL from the proxied blob', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    calls += 1;
    options.onload({
      status: 200,
      response: new window.Blob(['png'], { type: 'image/png' }),
      responseHeaders: '',
    });
  });
  try {
    const dataUrl = await fetchImageDataUrl(PNG_URL);
    assert.match(dataUrl, /^data:image\/png;base64,/);
    assert.equal(calls, 1);
    const cached = await fetchImageDataUrl(PNG_URL);
    assert.equal(cached, dataUrl);
    assert.equal(calls, 1);
  } finally {
    restore();
    cleanup();
  }
});

test('fetchImageDataUrl accepts http and HTTPS schemes case-insensitively', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    options.onload({
      status: 200,
      response: new window.Blob(['png'], { type: 'image/png' }),
      responseHeaders: '',
    });
  });
  try {
    assert.match(await fetchImageDataUrl('HTTP://cdn.test/a.png'), /^data:/);
    assert.match(await fetchImageDataUrl('HTTPS://cdn.test/b.png'), /^data:/);
  } finally {
    restore();
    cleanup();
  }
});

test('fetchImageDataUrl fetches a URL twice only once (cache hit)', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    calls += 1;
    options.onload({
      status: 200,
      response: new window.Blob(['png'], { type: 'image/png' }),
      responseHeaders: '',
    });
  });
  try {
    const first = await fetchImageDataUrl(PNG_URL);
    const second = await fetchImageDataUrl(PNG_URL);
    assert.equal(first, second);
    assert.equal(calls, 1);
  } finally {
    restore();
    cleanup();
  }
});

test('concurrent requests for one URL share a single transport call', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    calls += 1;
    options.onload({
      status: 200,
      response: new window.Blob(['png'], { type: 'image/png' }),
      responseHeaders: '',
    });
  });
  try {
    const [first, second] = await Promise.all([
      fetchImageDataUrl(OTHER_URL),
      fetchImageDataUrl(OTHER_URL),
    ]);
    assert.equal(first, second);
    assert.equal(calls, 1);
  } finally {
    restore();
    cleanup();
  }
});

test('a failed request rejects and is not cached', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  let mode = 'fail';
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    calls += 1;
    if (mode === 'fail') {
      options.onerror();
      return;
    }
    options.onload({
      status: 200,
      response: new window.Blob(['png'], { type: 'image/png' }),
      responseHeaders: '',
    });
  });
  try {
    await assert.rejects(fetchImageDataUrl(OTHER_URL), /proxy-failed/);
    mode = 'ok';
    await assert.doesNotReject(fetchImageDataUrl(OTHER_URL));
    assert.equal(calls, 2);
  } finally {
    restore();
    cleanup();
  }
});

test('an HTTP error status rejects and is not cached', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    calls += 1;
    options.onload({
      status: 403,
      // Deliberately untyped: the content-type guard accepts empty types, so
      // only the status check can reject this response.
      response: new window.Blob(['png']),
      responseHeaders: '',
    });
  });
  try {
    await assert.rejects(fetchImageDataUrl(OTHER_URL), (error) => {
      assert.equal(error.code, 'proxy-failed');
      return true;
    });
    // Nothing was cached and the in-flight entry was cleared, so a second call
    // reaches the transport again.
    await assert.rejects(fetchImageDataUrl(OTHER_URL), /proxy-failed/);
    assert.equal(calls, 2);
  } finally {
    restore();
    cleanup();
  }
});

test('a 2xx response whose body is not an image rejects and is not cached', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    calls += 1;
    options.onload({
      status: 200,
      response: new window.Blob(['<html>soft 404</html>'], { type: 'text/html' }),
      responseHeaders: '',
    });
  });
  try {
    await assert.rejects(fetchImageDataUrl(OTHER_URL), /proxy-failed/);
    await assert.rejects(fetchImageDataUrl(OTHER_URL), /proxy-failed/);
    assert.equal(calls, 2);
  } finally {
    restore();
    cleanup();
  }
});

test('a 2xx response whose blob has no type is accepted and cached', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    calls += 1;
    // No `type` option: `blob.type` is the empty string, which the content-type
    // guard must not treat as a non-image body.
    options.onload({
      status: 200,
      response: new window.Blob(['png']),
      responseHeaders: '',
    });
  });
  try {
    const dataUrl = await fetchImageDataUrl(PNG_URL);
    assert.match(dataUrl, /^data:/);
    const cached = await fetchImageDataUrl(PNG_URL);
    assert.equal(cached, dataUrl);
    assert.equal(calls, 1);
  } finally {
    restore();
    cleanup();
  }
});

test('clearProxyCache causes the next request to refetch', async () => {
  const { window, cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    calls += 1;
    options.onload({
      status: 200,
      response: new window.Blob(['png'], { type: 'image/png' }),
      responseHeaders: '',
    });
  });
  try {
    await fetchImageDataUrl(PNG_URL);
    await fetchImageDataUrl(PNG_URL);
    assert.equal(calls, 1);
    clearProxyCache();
    await fetchImageDataUrl(PNG_URL);
    assert.equal(calls, 2);
  } finally {
    restore();
    cleanup();
  }
});

test('non-http URLs reject immediately without touching the transport', async () => {
  const { cleanup } = installDom();
  clearProxyCache();
  let calls = 0;
  const restore = setGlobal('GM_xmlhttpRequest', () => {
    calls += 1;
  });
  try {
    await assert.rejects(fetchImageDataUrl('ftp://cdn.test/a.png'), /unsupported-scheme/);
    await assert.rejects(fetchImageDataUrl('javascript:alert(1)'), /unsupported-scheme/);
    await assert.rejects(fetchImageDataUrl('data:image/png;base64,AAAA'), /unsupported-scheme/);
    await assert.rejects(fetchImageDataUrl(''), /invalid-url/);
    await assert.rejects(fetchImageDataUrl(null), /invalid-url/);
    await assert.rejects(fetchImageDataUrl(42), /invalid-url/);
    assert.equal(calls, 0);
  } finally {
    restore();
    cleanup();
  }
});
