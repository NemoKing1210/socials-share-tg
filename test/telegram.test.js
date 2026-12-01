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

test('openShare uses window.open with noopener and reports success without a toast', () => {
  const env = installDom();
  const calls = [];
  const originalOpen = env.window.open;
  env.window.open = (...args) => {
    calls.push(args);
    return {};
  };
  try {
    assert.equal(
      openShare({ target: 'web', url: 'https://x.com/s/1', text: 'a b&c' }),
      true,
    );
    assert.deepEqual(calls, [[
      'https://t.me/share/url?url=https%3A%2F%2Fx.com%2Fs%2F1&text=a+b%26c',
      '_blank',
      'noopener',
    ]]);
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
    assert.match(toast.textContent, new RegExp(t('toast.shareBlocked').slice(0, 12)));
    const action = toast.querySelector('.sst-toast__action');
    assert.ok(action, 'the toast carries an action');
    assert.equal(action.textContent, t('toast.openTelegram'));
    action.click();
    assert.equal(calls.length, 2, 'the action retries window.open');
    assert.equal(calls[1][0], 'https://t.me/share/url?url=https%3A%2F%2Fx.com%2Fs%2F1');
    assert.equal(calls[1][1], '_blank');
    assert.equal(calls[1][2], 'noopener');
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
