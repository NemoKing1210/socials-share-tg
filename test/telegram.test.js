import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { buildShareUrl, openShare } from '../src/features/share/telegram.js';
import { t } from '../src/i18n/index.js';

// --- Pinned tests --------------------------------------------------------

test('web target encodes url and text', () => {
  assert.equal(
    buildShareUrl({ target: 'web', url: 'https://x.com/s/1', text: 'a b&c' }),
    'https://t.me/share/url?url=https%3A%2F%2Fx.com%2Fs%2F1&text=a+b%26c',
  );
});

test('desktop target uses tg://msg_url', () => {
  assert.match(buildShareUrl({ target: 'desktop', url: 'https://x.com/s/1' }), /^tg:\/\/msg_url\?url=/);
});

test('only http(s) urls are accepted; javascript/data yield null', () => {
  assert.equal(buildShareUrl({ target: 'web', url: 'javascript:alert(1)' }), null);
  assert.equal(buildShareUrl({ target: 'web', url: 'data:text/html,x' }), null);
  assert.equal(buildShareUrl({ target: 'web', url: '' }), null);
});

test('no text means no text param', () => {
  assert.equal(buildShareUrl({ target: 'web', url: 'https://a.b/c', text: '' }),
    'https://t.me/share/url?url=https%3A%2F%2Fa.b%2Fc');
});

test('oversized text is capped before encoding', () => {
  const url = buildShareUrl({ target: 'web', url: 'https://a.b/c', text: 'x'.repeat(5000) });
  assert.ok(url.length < 4500);
  assert.ok(url.startsWith('https://t.me/share/url?url='));
});

// --- openShare: web ------------------------------------------------------

test('openShare opens a blank tab, navigates it, and reports success without a toast', () => {
  const env = installDom();
  const calls = [];
  const stub = { opener: 'https://example.com/', location: { href: '' } };
  const originalOpen = env.window.open;
  env.window.open = (...args) => {
    calls.push(args);
    return stub;
  };
  try {
    assert.equal(
      openShare({ target: 'web', url: 'https://x.com/s/1', text: 'a b&c' }),
      true,
    );
    assert.deepEqual(calls, [['', '_blank']], 'the blank tab opens inside the gesture');
    assert.equal(stub.opener, null, 'the opened tab is isolated from this window');
    assert.equal(
      stub.location.href,
      'https://t.me/share/url?url=https%3A%2F%2Fx.com%2Fs%2F1&text=a+b%26c',
    );
    assert.equal(env.document.querySelector('.sst-toast'), null);
  } finally {
    env.window.open = originalOpen;
    env.cleanup();
  }
});

test('an opener assignment that throws does not turn a successful open into a failure', () => {
  const env = installDom();
  const stub = { location: { href: '' } };
  Object.defineProperty(stub, 'opener', {
    configurable: true,
    set() {
      throw new Error('proxy refuses opener');
    },
  });
  const originalOpen = env.window.open;
  env.window.open = () => stub;
  try {
    assert.equal(openShare({ target: 'web', url: 'https://x.com/s/1' }), true);
    assert.equal(stub.location.href, 'https://t.me/share/url?url=https%3A%2F%2Fx.com%2Fs%2F1');
    assert.equal(env.document.querySelector('.sst-toast'), null);
  } finally {
    env.window.open = originalOpen;
    env.cleanup();
  }
});

test('a blocked popup yields false and a sticky toast with an Open Telegram action', () => {
  const env = installDom();
  const calls = [];
  const originalOpen = env.window.open;
  env.window.open = (...args) => {
    calls.push(args);
    return null;
  };
  try {
    assert.equal(openShare({ target: 'web', url: 'https://x.com/s/1' }), false);
    const toast = env.document.querySelector('.sst-toast');
    assert.ok(toast, 'a toast is shown');
    assert.ok(toast.classList.contains('sst-toast--warning'), 'the toast is a warning');
    assert.equal(toast.querySelector('.sst-toast__progress'), null, 'duration 0 keeps it sticky');
    assert.match(toast.textContent, new RegExp(t('toast.shareBlocked').slice(0, 12)));
    const action = toast.querySelector('.sst-toast__action');
    assert.ok(action, 'the toast carries an action');
    assert.equal(action.textContent, t('toast.openTelegramAction'));
    action.click();
    assert.equal(calls.length, 2, 'the action retries window.open');
    assert.deepEqual(calls[1], ['', '_blank'], 'the retry opens a blank tab too');
  } finally {
    env.window.open = originalOpen;
    env.cleanup();
  }
});

// --- openShare: desktop --------------------------------------------------

test('openShare desktop navigates location.href to tg://', () => {
  // jsdom's real `window.location` is non-configurable, so the test swaps the
  // whole `window` global for a plain object with a writable `location`.
  const fakeWindow = { location: { href: '' } };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    value: fakeWindow,
    configurable: true,
    writable: true,
  });
  try {
    assert.equal(
      openShare({ target: 'desktop', url: 'https://x.com/s/1', text: 'hi' }),
      true,
    );
    assert.equal(
      fakeWindow.location.href,
      'tg://msg_url?url=https%3A%2F%2Fx.com%2Fs%2F1&text=hi',
    );
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  }
});

// --- openShare: scheme re-validation -------------------------------------

test('openShare rejects a non-http url without opening anything', () => {
  const env = installDom();
  let opened = 0;
  const originalOpen = env.window.open;
  env.window.open = () => {
    opened += 1;
    return {};
  };
  try {
    assert.equal(openShare({ target: 'web', url: 'javascript:alert(1)' }), false);
    assert.equal(opened, 0);
    assert.ok(env.document.querySelector('.sst-toast'));
  } finally {
    env.window.open = originalOpen;
    env.cleanup();
  }
});
