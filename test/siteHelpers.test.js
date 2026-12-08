import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  shadowQueryAll,
  lightQueryAll,
  containerQueryAll,
  shadowClosest,
  textOf,
  imageSources,
  pageTheme,
  trimText,
} from '../src/sites/helpers.js';

test('shadowQueryAll finds matches in nested open shadow roots', () => {
  const { document, cleanup } = installDom('<div id="host"></div>');
  const host = document.getElementById('host');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<span class="target" id="a"></span><div id="nested"></div>';
  const nested = root.getElementById('nested');
  const inner = nested.attachShadow({ mode: 'open' });
  inner.innerHTML = '<span class="target" id="b"></span>';

  const found = shadowQueryAll(document, '.target');

  assert.deepEqual(found.map((node) => node.id), ['a', 'b']);
  cleanup();
});

test('shadowQueryAll includes a matching root element', () => {
  const { document, cleanup } = installDom();
  const root = document.createElement('div');
  root.className = 'target';
  document.body.appendChild(root);

  assert.deepEqual(shadowQueryAll(root, '.target'), [root]);
  cleanup();
});

test('shadowQueryAll never throws on a bad selector', () => {
  const { document, cleanup } = installDom('<p>x</p>');
  assert.deepEqual(shadowQueryAll(document, '[[['), []);
  cleanup();
});

test('lightQueryAll finds light matches without entering shadow roots', () => {
  const { document, cleanup } = installDom('<div id="host"></div>');
  const host = document.getElementById('host');
  host.attachShadow({ mode: 'open' }).innerHTML = '<span class="target" id="shadow"></span>';
  const light = document.createElement('span');
  light.className = 'target';
  light.id = 'light';
  document.body.appendChild(light);

  assert.deepEqual(
    lightQueryAll(document, '.target').map((node) => node.id),
    ['light'],
    'the shadow-root match is skipped',
  );

  // The expensive part of the deep walk is the `*` sweep; the light query
  // must never run it.
  const original = document.querySelectorAll;
  let starScans = 0;
  document.querySelectorAll = function patched(selector) {
    if (selector === '*') starScans += 1;
    return original.call(this, selector);
  };
  try {
    assert.equal(lightQueryAll(document, '.target').length, 1);
    assert.equal(starScans, 0);
  } finally {
    document.querySelectorAll = original;
  }
  cleanup();
});

test('containerQueryAll walks shadows only for an adapter that declares them', () => {
  const { document, cleanup } = installDom('<div id="host"></div>');
  const host = document.getElementById('host');
  host.attachShadow({ mode: 'open' }).innerHTML = '<main id="shadow-main"></main>';

  assert.deepEqual(
    containerQueryAll({ containerSelector: 'main' }, document),
    [],
    'a light-DOM adapter does not enter the shadow root',
  );
  assert.equal(
    containerQueryAll({ containerSelector: 'main', shadow: true }, document)[0]?.id,
    'shadow-main',
    'Reddit still reads through shadow boundaries',
  );

  assert.deepEqual(containerQueryAll(null, document), []);
  assert.deepEqual(containerQueryAll({}, document), []);
  cleanup();
});

test('shadowClosest walks out through the shadow host', () => {
  const { document, cleanup } = installDom('<section class="post"><div id="host"></div></section>');
  const host = document.getElementById('host');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<div><button id="btn">x</button></div>';
  const button = root.getElementById('btn');

  assert.equal(shadowClosest(button, '.post').className, 'post');
  assert.equal(shadowClosest(button, 'button'), button);
  assert.equal(shadowClosest(button.firstChild, 'button'), button);
  assert.equal(shadowClosest(button, '.missing'), null);
  cleanup();
});

test('textOf trims and collapses whitespace', () => {
  const { document, cleanup } = installDom('<div id="t">  hello\n\n  world  </div>');
  assert.equal(textOf(document.getElementById('t')), 'hello world');
  assert.equal(textOf(null), '');
  cleanup();
});

test('imageSources returns absolute http(s) src values, deduplicated', () => {
  const { document, cleanup } = installDom(
    '<img src="/a.png"><img src="https://cdn.example/b.png"><img src="/a.png">' +
      '<img data-src="/not-used.png"><img src=""><img src="javascript:alert(1)">',
    { url: 'https://site.example/page' },
  );

  assert.deepEqual(imageSources(document), [
    'https://site.example/a.png',
    'https://cdn.example/b.png',
  ]);
  cleanup();
});

test('trimText collapses whitespace and truncates with an ellipsis', () => {
  assert.equal(trimText('a  b\n\nc', 10), 'a b c');
  assert.equal(trimText('   ', 10), '');
  assert.equal(trimText(null, 10), '');
  assert.equal(trimText('abcdef', 4), 'abc…');
  assert.equal(trimText('abc', 3), 'abc');
  assert.equal(trimText('abcdef', 0), 'abcdef');
});

test('pageTheme prefers the meta color-scheme', () => {
  const { cleanup } = installDom('<meta name="color-scheme" content="dark">');
  assert.equal(pageTheme(), 'dark');
  cleanup();
});

test('pageTheme reads meta light before a dark computed background', () => {
  const { cleanup } = installDom('<meta name="color-scheme" content="light">');
  globalThis.getComputedStyle = () => ({ backgroundColor: 'rgb(0, 0, 0)' });
  assert.equal(pageTheme(), 'light');
  cleanup();
});

test('pageTheme falls back to background luminance', () => {
  const { cleanup } = installDom();
  globalThis.getComputedStyle = () => ({ backgroundColor: 'rgb(0, 0, 0)' });
  assert.equal(pageTheme(), 'dark');
  globalThis.getComputedStyle = () => ({ backgroundColor: 'rgb(255, 255, 255)' });
  assert.equal(pageTheme(), 'light');
  globalThis.getComputedStyle = () => ({ backgroundColor: 'rgba(0, 0, 0, 0)' });
  assert.equal(pageTheme(), 'light');
  cleanup();
});

test('pageTheme without a DOM falls back to light', () => {
  assert.equal(pageTheme(), 'light');
});
