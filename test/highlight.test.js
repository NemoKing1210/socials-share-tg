import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import {
  clearActivePostHighlight,
  getHighlightedPost,
  highlightPost,
} from '../src/features/shareHotkey/highlight.js';

/** Give an element a fixed viewport box. */
function measure(element, { top, left, right, bottom }) {
  element.getBoundingClientRect = () => ({
    top, left, right, bottom,
    width: right - left,
    height: bottom - top,
    toJSON() {},
  });
  return element;
}

test('highlighting a post records it and clears the previous one', () => {
  const env = installDom('<article id="a"></article><article id="b"></article>');
  try {
    const a = measure(env.document.getElementById('a'), {
      top: 100, left: 40, right: 640, bottom: 500,
    });
    const b = measure(env.document.getElementById('b'), {
      top: 200, left: 60, right: 700, bottom: 600,
    });

    assert.equal(highlightPost(a), a);
    assert.equal(getHighlightedPost(), a);

    highlightPost(b);
    assert.equal(getHighlightedPost(), b);

    clearActivePostHighlight();
    assert.equal(getHighlightedPost(), null);
  } finally {
    clearActivePostHighlight();
    env.cleanup();
  }
});

test('a detached or unusable node is ignored without throwing', () => {
  const env = installDom('');
  try {
    highlightPost(null);
    highlightPost({});
    assert.equal(getHighlightedPost(), null);
    assert.doesNotThrow(() => clearActivePostHighlight());
  } finally {
    env.cleanup();
  }
});

test('the highlight leaves the post markup alone', () => {
  const env = installDom('<article id="a"></article>');
  try {
    // jsdom reports a zero box, so there is nothing to cut out.
    const a = env.document.getElementById('a');
    assert.equal(highlightPost(a), a);
    assert.equal(getHighlightedPost(), a);
    assert.equal(a.classList.length, 0, 'no outline class is stamped on the post');
    assert.equal(env.document.querySelector('.sst-post-dim'), null);
  } finally {
    clearActivePostHighlight();
    env.cleanup();
  }
});

test('highlighting dims the page through a padded cut-out around the post', () => {
  const env = installDom('<article id="a"></article>');
  try {
    const a = measure(env.document.getElementById('a'), {
      top: 100, left: 40, right: 640, bottom: 500,
    });
    highlightPost(a);

    const dim = env.document.querySelector('.sst-post-dim');
    assert.ok(dim, 'one dim layer is added to the page');
    assert.equal(dim.getAttribute('aria-hidden'), 'true');
    assert.match(dim.style.clipPath, /^polygon\(evenodd,/);
    assert.match(dim.style.clipPath, /32px 92px/, 'the hole starts 8 px above-left of the post');
    assert.match(dim.style.clipPath, /648px 508px/, 'and ends 8 px below-right');
  } finally {
    clearActivePostHighlight();
    env.cleanup();
  }
});

test('the dim layer follows the highlight and disappears with it', () => {
  const env = installDom('<article id="a"></article><article id="b"></article>');
  try {
    const a = measure(env.document.getElementById('a'), {
      top: 100, left: 40, right: 640, bottom: 500,
    });
    const b = measure(env.document.getElementById('b'), {
      top: 200, left: 60, right: 700, bottom: 600,
    });

    highlightPost(a);
    highlightPost(b);

    const layers = env.document.querySelectorAll('.sst-post-dim');
    assert.equal(layers.length, 1, 'moving the highlight reuses the layer');
    assert.match(layers[0].style.clipPath, /52px 192px/, 'the hole moved to the next post');

    clearActivePostHighlight();
    assert.equal(env.document.querySelector('.sst-post-dim'), null);
  } finally {
    clearActivePostHighlight();
    env.cleanup();
  }
});

test('a post inside a shadow root is dimmed from the light DOM', () => {
  const env = installDom('<div id="host"></div>');
  try {
    const host = env.document.getElementById('host');
    const shadow = host.attachShadow({ mode: 'open' });
    const post = measure(env.document.createElement('article'), {
      top: 100, left: 40, right: 640, bottom: 500,
    });
    shadow.appendChild(post);

    highlightPost(post);
    assert.ok(env.document.querySelector('.sst-post-dim'),
      'the scrim lives in the main document, above the shadow tree');
    assert.equal(shadow.querySelectorAll('style').length, 0,
      'nothing is injected into the host page markup');
  } finally {
    clearActivePostHighlight();
    env.cleanup();
  }
});
