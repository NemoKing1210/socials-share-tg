import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { isSecure, canWriteImages, writePng, writeText } from '../src/utils/clipboard.js';

/** Define an own property, returning a restorer for the original descriptor. */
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

/** Minimal ClipboardItem stand-in: records the payload and exposes its types. */
class FakeClipboardItem {
  constructor(items) {
    this.items = items;
    this.types = Object.keys(items);
  }
}

test('isSecure is true for https pages and false for http', () => {
  const secure = installDom('', { url: 'https://example.com/' });
  try {
    assert.equal(isSecure(), true);
  } finally {
    secure.cleanup();
  }

  const insecure = installDom('', { url: 'http://example.com/' });
  try {
    assert.equal(isSecure(), false);
  } finally {
    insecure.cleanup();
  }
});

test('isSecure is false without a browser global', () => {
  assert.equal(isSecure(), false);
});

test('canWriteImages requires a secure context, ClipboardItem and clipboard.write', () => {
  const { window, cleanup } = installDom('', { url: 'https://example.com/' });
  const restoreClipboard = override(window.navigator, 'clipboard', { write: async () => {} });
  try {
    assert.equal(canWriteImages(), false, 'ClipboardItem is missing');
    const restoreItem = override(window, 'ClipboardItem', FakeClipboardItem);
    try {
      assert.equal(canWriteImages(), true);
    } finally {
      restoreItem();
    }
    assert.equal(canWriteImages(), false, 'ClipboardItem was removed again');
  } finally {
    restoreClipboard();
    cleanup();
  }
});

test('canWriteImages is false in an insecure context even with the API present', () => {
  const { window, cleanup } = installDom('', { url: 'http://example.com/' });
  const restoreItem = override(window, 'ClipboardItem', FakeClipboardItem);
  const restoreClipboard = override(window.navigator, 'clipboard', { write: async () => {} });
  try {
    assert.equal(canWriteImages(), false);
  } finally {
    restoreClipboard();
    restoreItem();
    cleanup();
  }
});

test('writeText uses navigator.clipboard.writeText when available', async () => {
  const { window, cleanup } = installDom('', { url: 'https://example.com/' });
  const calls = [];
  const restoreClipboard = override(window.navigator, 'clipboard', {
    writeText: async (text) => {
      calls.push(text);
    },
  });
  try {
    await writeText('  hello  ');
    assert.deepEqual(calls, ['  hello  '], 'the text is passed through unchanged');
  } finally {
    restoreClipboard();
    cleanup();
  }
});

test('writeText falls back to a textarea, execCommand and restores focus', async () => {
  const { window, document, cleanup } = installDom(
    '<!doctype html><html><body><input id="target"></body></html>',
    { url: 'https://example.com/' },
  );
  const target = document.getElementById('target');
  target.focus();
  const calls = [];
  let sawTextarea = null;
  const restoreExec = override(document, 'execCommand', (command) => {
    calls.push(command);
    const textarea = document.querySelector('textarea');
    sawTextarea = { tag: textarea?.tagName, value: textarea?.value };
    return true;
  });
  try {
    await writeText('copy me');
    assert.deepEqual(calls, ['copy']);
    assert.deepEqual(sawTextarea, { tag: 'TEXTAREA', value: 'copy me' });
    assert.equal(document.querySelectorAll('textarea').length, 0, 'textarea removed');
    assert.equal(document.activeElement, target, 'focus restored');
  } finally {
    restoreExec();
    cleanup();
  }
});

test('writeText rejects when execCommand is unavailable', async () => {
  const { document, cleanup } = installDom('', { url: 'https://example.com/' });
  try {
    await assert.rejects(
      writeText('copy me'),
      (error) => error.message === 'clipboard-text-unsupported',
    );
    assert.equal(document.querySelectorAll('textarea').length, 0);
  } finally {
    cleanup();
  }
});

test('writeText rejects when execCommand returns false and still restores focus', async () => {
  const { document, cleanup } = installDom(
    '<!doctype html><html><body><input id="target"></body></html>',
    { url: 'https://example.com/' },
  );
  const target = document.getElementById('target');
  target.focus();
  const restoreExec = override(document, 'execCommand', () => false);
  try {
    await assert.rejects(
      writeText('copy me'),
      (error) => error.message === 'clipboard-text-unsupported',
    );
    assert.equal(document.querySelectorAll('textarea').length, 0);
    assert.equal(document.activeElement, target, 'focus restored');
  } finally {
    restoreExec();
    cleanup();
  }
});

test('writePng writes a single image/png ClipboardItem', async () => {
  const { window, cleanup } = installDom('', { url: 'https://example.com/' });
  const writes = [];
  const restoreItem = override(window, 'ClipboardItem', FakeClipboardItem);
  const restoreClipboard = override(window.navigator, 'clipboard', {
    write: async (items) => {
      writes.push(items);
    },
  });
  try {
    const blob = new Blob(['x'], { type: 'image/png' });
    await writePng(blob);
    assert.equal(writes.length, 1);
    assert.ok(Array.isArray(writes[0]));
    assert.equal(writes[0].length, 1);
    const [item] = writes[0];
    assert.ok(item instanceof FakeClipboardItem);
    assert.ok(item.types.includes('image/png'));
    assert.equal(item.items['image/png'], blob);
  } finally {
    restoreClipboard();
    restoreItem();
    cleanup();
  }
});

test('writePng passes a promised blob through to ClipboardItem', async () => {
  const { window, cleanup } = installDom('', { url: 'https://example.com/' });
  const writes = [];
  const restoreItem = override(window, 'ClipboardItem', FakeClipboardItem);
  const restoreClipboard = override(window.navigator, 'clipboard', {
    write: async (items) => {
      writes.push(items);
    },
  });
  try {
    const pending = Promise.resolve(new Blob(['x'], { type: 'image/png' }));
    await writePng(pending);
    assert.equal(writes[0][0].items['image/png'], pending);
  } finally {
    restoreClipboard();
    restoreItem();
    cleanup();
  }
});

test('writePng rejects when ClipboardItem is missing', async () => {
  const { window, cleanup } = installDom('', { url: 'https://example.com/' });
  const restoreClipboard = override(window.navigator, 'clipboard', { write: async () => {} });
  try {
    await assert.rejects(
      writePng(new Blob([])),
      (error) => error.message === 'clipboard-images-unsupported',
    );
  } finally {
    restoreClipboard();
    cleanup();
  }
});

test('writePng rejects when clipboard.write is missing', async () => {
  const { window, cleanup } = installDom('', { url: 'https://example.com/' });
  const restoreItem = override(window, 'ClipboardItem', FakeClipboardItem);
  try {
    await assert.rejects(
      writePng(new Blob([])),
      (error) => error.message === 'clipboard-images-unsupported',
    );
  } finally {
    restoreItem();
    cleanup();
  }
});
