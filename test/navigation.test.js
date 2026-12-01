import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { watchNavigation } from '../src/utils/navigation.js';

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
