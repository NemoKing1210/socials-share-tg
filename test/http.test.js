import test from 'node:test';
import assert from 'node:assert/strict';
import { request, normalizeHeaders } from '../src/utils/http.js';

const TARGET = 'https://api.test/image.png';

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

/** Run `fn` with any userscript manager transport removed, then restore it. */
async function withoutGm(fn) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'GM_xmlhttpRequest');
  delete globalThis.GM_xmlhttpRequest;
  try {
    return await fn();
  } finally {
    if (original) Object.defineProperty(globalThis, 'GM_xmlhttpRequest', original);
  }
}

test('normalizeHeaders lower-cases and trims raw header strings', () => {
  const headers = normalizeHeaders('Content-Type:  image/png \r\nX-Test: 1\r\nbad-line\r\n: empty\r\n');
  assert.deepEqual(headers, { 'content-type': 'image/png', 'x-test': '1' });
});

test('normalizeHeaders accepts Headers-like objects via forEach', () => {
  const headers = normalizeHeaders({
    forEach(callback) {
      callback(' image/png ', ' Content-Type ');
      callback('42', 'X-Count');
    },
  });
  assert.deepEqual(headers, { 'content-type': 'image/png', 'x-count': '42' });
});

test('normalizeHeaders returns an empty object for missing input', () => {
  assert.deepEqual(normalizeHeaders(undefined), {});
  assert.deepEqual(normalizeHeaders(''), {});
});

test('request uses GM_xmlhttpRequest and resolves status, response and headers', async () => {
  let seen = null;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    seen = options;
    options.onload({
      status: 200,
      response: 'BLOB',
      responseHeaders: 'Content-Type: image/png\r\nX-A:  1 ',
    });
  });
  try {
    const result = await request({ url: TARGET, referrer: 'https://example.com/' });
    assert.equal(result.status, 200);
    assert.equal(result.response, 'BLOB');
    assert.deepEqual(result.headers, { 'content-type': 'image/png', 'x-a': '1' });
    assert.equal(seen.url, TARGET);
    assert.equal(seen.method, 'GET');
    assert.equal(seen.responseType, 'blob');
    assert.equal(seen.timeout, 20000);
    assert.equal(seen.referrer, 'https://example.com/');
    assert.equal(seen.anonymous, false);
  } finally {
    restore();
  }
});

test('request forwards method, headers, timeout and responseType to GM', async () => {
  let seen = null;
  const restore = setGlobal('GM_xmlhttpRequest', (options) => {
    seen = options;
    options.onload({ status: 204, response: undefined, responseHeaders: '' });
  });
  try {
    const headers = { 'X-Key': 'value' };
    const result = await request({
      url: TARGET,
      method: 'POST',
      headers,
      timeout: 1500,
      responseType: 'arraybuffer',
    });
    assert.equal(result.status, 204);
    assert.equal(seen.method, 'POST');
    assert.deepEqual(seen.headers, headers);
    assert.equal(seen.timeout, 1500);
    assert.equal(seen.responseType, 'arraybuffer');
  } finally {
    restore();
  }
});

test('request rejects with the URL when GM reports an error', async () => {
  const restore = setGlobal('GM_xmlhttpRequest', (options) => options.onerror());
  try {
    await assert.rejects(
      request({ url: TARGET }),
      (error) => error instanceof Error && error.message.includes(TARGET),
    );
  } finally {
    restore();
  }
});

test('request rejects with the URL when GM times out', async () => {
  const restore = setGlobal('GM_xmlhttpRequest', (options) => options.ontimeout());
  try {
    await assert.rejects(
      request({ url: TARGET }),
      (error) => error instanceof Error && error.message.includes(TARGET),
    );
  } finally {
    restore();
  }
});

test('request rejects with an AbortError when GM aborts', async () => {
  const restore = setGlobal('GM_xmlhttpRequest', (options) => options.onabort());
  try {
    await assert.rejects(
      request({ url: TARGET }),
      (error) => error.name === 'AbortError' && error.message.includes(TARGET),
    );
  } finally {
    restore();
  }
});

test('request never throws synchronously', async () => {
  const restore = setGlobal('GM_xmlhttpRequest', () => {
    throw new Error('transport blew up');
  });
  try {
    let pending;
    assert.doesNotThrow(() => {
      pending = request({ url: TARGET });
    });
    await assert.rejects(pending, (error) => error.message.includes(TARGET));
  } finally {
    restore();
  }
});

test('request falls back to fetch and resolves a blob with normalised headers', async () => {
  const blob = new Blob(['abc'], { type: 'image/png' });
  const calls = [];
  const fakeFetch = async (url, options) => {
    calls.push({ url, options });
    return {
      status: 201,
      headers: {
        forEach(callback) {
          callback('image/png', 'Content-Type');
          callback('42', 'X-Count');
        },
      },
      blob: async () => blob,
    };
  };

  await withoutGm(async () => {
    const restoreFetch = setGlobal('fetch', fakeFetch);
    try {
      const result = await request({
        url: TARGET,
        method: 'POST',
        headers: { 'X-Test': '1' },
        timeout: 5000,
      });
      assert.equal(result.status, 201);
      assert.equal(result.response, blob);
      assert.deepEqual(result.headers, { 'content-type': 'image/png', 'x-count': '42' });
      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, TARGET);
      assert.equal(calls[0].options.method, 'POST');
      assert.deepEqual(calls[0].options.headers, { 'X-Test': '1' });
      assert.ok(calls[0].options.signal, 'an AbortSignal is passed to fetch');
    } finally {
      restoreFetch();
    }
  });
});

test('request reads arraybuffer and text responses', async () => {
  const buffer = new ArrayBuffer(4);
  const fakeFetch = async () => ({
    status: 200,
    headers: { forEach() {} },
    arrayBuffer: async () => buffer,
    text: async () => 'plain body',
  });

  await withoutGm(async () => {
    const restoreFetch = setGlobal('fetch', fakeFetch);
    try {
      const binary = await request({ url: TARGET, responseType: 'arraybuffer' });
      assert.equal(binary.response, buffer);
      const text = await request({ url: TARGET, responseType: 'text' });
      assert.equal(text.response, 'plain body');
    } finally {
      restoreFetch();
    }
  });
});

test('request rejects with the URL when fetch fails', async () => {
  await withoutGm(async () => {
    const restoreFetch = setGlobal('fetch', async () => {
      throw new Error('network down');
    });
    try {
      await assert.rejects(
        request({ url: TARGET }),
        (error) => error instanceof Error && error.message.includes(TARGET),
      );
    } finally {
      restoreFetch();
    }
  });
});

test('request aborts the fetch after the timeout', async () => {
  const fakeFetch = (url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  });

  await withoutGm(async () => {
    const restoreFetch = setGlobal('fetch', fakeFetch);
    try {
      await assert.rejects(
        request({ url: TARGET, timeout: 10 }),
        (error) => error instanceof Error && error.message.includes(TARGET),
      );
    } finally {
      restoreFetch();
    }
  });
});
