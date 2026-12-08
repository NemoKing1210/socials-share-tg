import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { watchNavigation, setNavigationPolling } from '../src/utils/navigation.js';

// The watcher patches the window's history once, so every test in this file
// shares one installed DOM; the helper restores the process afterwards.
const { window, cleanup } = installDom();
test.after(cleanup);

test('pushState notifies with the new href', () => {
  const seen = [];
  const off = watchNavigation((href) => seen.push(href));
  window.history.pushState({}, '', '/next');
  off();
  assert.deepEqual(seen, ['https://example.com/next']);
});

test('replaceState notifies with the new href', () => {
  const seen = [];
  const off = watchNavigation((href) => seen.push(href));
  window.history.replaceState({}, '', '/replaced');
  off();
  assert.deepEqual(seen, ['https://example.com/replaced']);
});

test('popstate notifies with the current href', () => {
  window.history.pushState({}, '', '/current');
  const seen = [];
  const off = watchNavigation((href) => seen.push(href));
  window.dispatchEvent(new window.PopStateEvent('popstate'));
  off();
  assert.deepEqual(seen, ['https://example.com/current']);
});

test('unsubscribe stops delivery', () => {
  const seen = [];
  const off = watchNavigation((href) => seen.push(href));
  window.history.pushState({}, '', '/one');
  off();
  window.history.pushState({}, '', '/two');
  assert.deepEqual(seen, ['https://example.com/one']);
});

test('a throwing listener never breaks the others', () => {
  const seen = [];
  const offBad = watchNavigation(() => { throw new Error('boom'); });
  const offGood = watchNavigation((href) => seen.push(href));
  assert.doesNotThrow(() => window.history.pushState({}, '', '/three'));
  offBad();
  offGood();
  assert.deepEqual(seen, ['https://example.com/three']);
});

test('a framework navigation event notifies once even as it bubbles', () => {
  const seen = [];
  const off = watchNavigation((href) => seen.push(href));
  try {
    // Dispatched on document with bubbles: the watcher listens on both
    // document and window; the duplicate must be collapsed.
    document.dispatchEvent(new window.CustomEvent('yt-navigate-finish', {
      bubbles: true,
    }));
    assert.deepEqual(seen, [window.location.href]);
  } finally {
    off();
  }
});

test('the URL poll reports a change no other signal saw', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const seen = [];
  const off = watchNavigation((href) => seen.push(href));
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'location');

  try {
    setNavigationPolling(true);
    Object.defineProperty(globalThis, 'location', {
      value: { href: 'https://example.com/polled' },
      configurable: true,
    });
    t.mock.timers.tick(700);
    assert.deepEqual(seen, ['https://example.com/polled']);
  } finally {
    setNavigationPolling(false);
    off();
    if (previous) Object.defineProperty(globalThis, 'location', previous);
    t.mock.timers.reset();
  }
});

test('the URL poll stays silent while the address is unchanged', (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const seen = [];
  const off = watchNavigation((href) => seen.push(href));

  try {
    setNavigationPolling(true);
    t.mock.timers.tick(2100);
    assert.deepEqual(seen, []);
  } finally {
    setNavigationPolling(false);
    off();
    t.mock.timers.reset();
  }
});
