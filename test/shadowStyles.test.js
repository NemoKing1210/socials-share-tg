import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { collectShadowStyles } from '../src/features/screenshot/shadowStyles.js';

function setup() {
  const env = installDom('<div id="post"></div>');
  const post = env.document.getElementById('post');
  return { ...env, post };
}

test('collectShadowStyles returns CSS from a shadow root style element', () => {
  const { document, post, cleanup } = setup();
  try {
    const host = document.createElement('div');
    post.appendChild(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>.card { color: red; }</style><span>body</span>';

    const css = collectShadowStyles(post);
    assert.match(css, /\.card \{ color: red; \}/);
  } finally {
    cleanup();
  }
});

test('collectShadowStyles includes nested shadow roots exactly once', () => {
  const { document, post, cleanup } = setup();
  try {
    const host = document.createElement('div');
    post.appendChild(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>.outer { color: red; }</style><div id="nested"></div>';

    const nestedHost = root.getElementById('nested');
    const inner = nestedHost.attachShadow({ mode: 'open' });
    inner.innerHTML = '<style>.inner { color: blue; }</style>';

    const css = collectShadowStyles(post);
    assert.match(css, /\.outer \{ color: red; \}/);
    assert.match(css, /\.inner \{ color: blue; \}/);
    assert.equal(css.split('.outer').length - 1, 1);
    assert.equal(css.split('.inner').length - 1, 1);
  } finally {
    cleanup();
  }
});

test('collectShadowStyles returns an empty string when there are no shadow roots', () => {
  const { post, cleanup } = setup();
  try {
    post.innerHTML = '<style>.light { color: green; }</style><p>text</p>';
    assert.equal(collectShadowStyles(post), '');
  } finally {
    cleanup();
  }
});

test('collectShadowStyles serialises adoptedStyleSheets via cssRules', () => {
  const { document, post, cleanup } = setup();
  try {
    const host = document.createElement('div');
    post.appendChild(host);
    const root = host.attachShadow({ mode: 'open' });
    Object.defineProperty(root, 'adoptedStyleSheets', {
      configurable: true,
      value: [{ cssRules: [{ cssText: '.adopted { color: green; }' }] }],
    });

    assert.match(collectShadowStyles(post), /\.adopted \{ color: green; \}/);
  } finally {
    cleanup();
  }
});

test('collectShadowStyles ignores a throwing cssRules getter', () => {
  const { document, post, cleanup } = setup();
  try {
    const host = document.createElement('div');
    post.appendChild(host);
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>.safe { color: black; }</style>';
    Object.defineProperty(root, 'adoptedStyleSheets', {
      configurable: true,
      value: [{
        get cssRules() {
          throw new Error('blocked');
        },
      }],
    });

    const css = collectShadowStyles(post);
    assert.match(css, /\.safe \{ color: black; \}/);
  } finally {
    cleanup();
  }
});
