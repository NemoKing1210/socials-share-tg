import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { el, escapeHtml, isOwnUi, eachNode } from '../src/utils/dom.js';

test('escapeHtml escapes all five entities', () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`),
    '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
});

test('isOwnUi is true inside injected UI, false for page nodes', () => {
  const { document, cleanup } = installDom('<div class="sst-menu"><span id="in">x</span></div><p id="out">y</p>');
  assert.equal(isOwnUi(document.getElementById('in')), true);
  assert.equal(isOwnUi(document.getElementById('out')), false);
  cleanup();
});

test('isOwnUi follows composedPath into shadow roots', () => {
  const { window, document, cleanup } = installDom();
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = '<button class="sst-share-btn">x</button>';
  document.body.appendChild(host);
  const event = new window.PointerEvent('pointerdown', { bubbles: true, composed: true });
  root.querySelector('button').dispatchEvent(event);
  assert.equal(isOwnUi(event), true);
  cleanup();
});

test('isOwnUi is false for text nodes, null and detached elements', () => {
  const { document, cleanup } = installDom('<div class="sst-menu">hello</div>');
  const text = document.querySelector('.sst-menu').firstChild;
  assert.equal(isOwnUi(text), false);
  assert.equal(isOwnUi(null), false);
  assert.equal(isOwnUi(undefined), false);
  assert.equal(isOwnUi(document.createElement('div')), false);
  const detached = document.createElement('div');
  detached.className = 'sst-menu';
  assert.equal(isOwnUi(detached), false);
  cleanup();
});

test('el sets tag, class and text', () => {
  const { cleanup } = installDom();
  const node = el('span', 'sst-x', 'hi');
  assert.equal(node.tagName, 'SPAN');
  assert.equal(node.className, 'sst-x');
  assert.equal(node.textContent, 'hi');
  cleanup();
});

test('eachNode walks array-like collections by index', () => {
  const seen = [];
  eachNode({ length: 2, 0: 'a', 1: 'b' }, (item, index) => seen.push(`${index}:${item}`));
  assert.deepEqual(seen, ['0:a', '1:b']);
});
