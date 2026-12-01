import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom } from './helpers/dom.js';
import { beginCapture, setCaptureBusy } from '../src/features/screenshot/prepare.js';
import { t } from '../src/i18n/index.js';

const POST_HTML = `
  <article id="post">
    <img id="lazy" src="https://cdn.test/a.png" loading="lazy">
    <img id="lazy-source" data-lazy-src="https://cdn.test/b.png">
    <div id="chrome" class="site-chrome">chrome</div>
  </article>
`;

function setup() {
  const env = installDom(POST_HTML, { url: 'https://site.example/p/1' });
  const post = env.document.getElementById('post');
  return { ...env, post };
}

test('setCaptureBusy toggles the busy class on the document element', () => {
  const { document, cleanup } = installDom();
  try {
    setCaptureBusy(true);
    assert.equal(document.documentElement.classList.contains('sst-busy'), true);
    setCaptureBusy(false);
    assert.equal(document.documentElement.classList.contains('sst-busy'), false);
    assert.doesNotThrow(() => setCaptureBusy(true));
  } finally {
    cleanup();
  }
});

test('beginCapture prepares images and hides selected nodes while busy', async () => {
  const { document, post, cleanup } = setup();
  let restore = () => {};
  try {
    restore = await beginCapture(post, {
      waitForImagesMs: 20,
      hideSelectors: ['.site-chrome'],
    });

    assert.equal(document.documentElement.classList.contains('sst-busy'), true);

    const lazy = document.getElementById('lazy');
    assert.equal(lazy.getAttribute('loading'), 'eager');
    assert.equal(lazy.getAttribute('src'), 'https://cdn.test/a.png');

    const lazySource = document.getElementById('lazy-source');
    assert.equal(lazySource.getAttribute('loading'), 'eager');
    assert.equal(lazySource.getAttribute('src'), 'https://cdn.test/b.png');

    assert.equal(document.getElementById('chrome').classList.contains('sst-capture-hide'), true);
  } finally {
    restore();
    cleanup();
  }
});

test('restore undoes every preparation change and is idempotent', async () => {
  const { document, post, cleanup } = setup();
  try {
    const restore = await beginCapture(post, {
      waitForImagesMs: 10,
      hideSelectors: ['.site-chrome'],
    });
    restore();
    restore();

    assert.equal(document.documentElement.classList.contains('sst-busy'), false);

    const lazy = document.getElementById('lazy');
    assert.equal(lazy.getAttribute('loading'), 'lazy');
    assert.equal(lazy.getAttribute('src'), 'https://cdn.test/a.png');

    const lazySource = document.getElementById('lazy-source');
    assert.equal(lazySource.hasAttribute('loading'), false);
    assert.equal(lazySource.hasAttribute('src'), false);

    assert.equal(document.getElementById('chrome').classList.contains('sst-capture-hide'), false);
  } finally {
    cleanup();
  }
});

test('beginCapture appends the caption as the last child and restore removes it', async () => {
  const { document, post, cleanup } = setup();
  const caption = { site: 'X (Twitter)', url: 'https://x.com/a/status/1' };
  try {
    const restore = await beginCapture(post, { waitForImagesMs: 10, caption });

    const node = post.lastElementChild;
    assert.ok(node);
    assert.equal(node.className, 'sst-capture-caption');
    assert.equal(node.textContent, t('screenshot.captionText', caption));

    restore();
    assert.equal(post.querySelector('.sst-capture-caption'), null);
  } finally {
    cleanup();
  }
});

test('beginCapture adds no caption node by default', async () => {
  const { post, cleanup } = setup();
  try {
    const restore = await beginCapture(post, { waitForImagesMs: 10 });
    assert.equal(post.querySelector('.sst-capture-caption'), null);
    restore();
  } finally {
    cleanup();
  }
});

test('beginCapture settles within waitForImagesMs + 100 when images never load', async () => {
  const { document, post, cleanup } = setup();
  const waitForImagesMs = 80;
  try {
    const started = Date.now();
    const restore = await beginCapture(post, { waitForImagesMs });
    const elapsed = Date.now() - started;

    assert.ok(
      elapsed <= waitForImagesMs + 100,
      `began in ${elapsed}ms, expected <= ${waitForImagesMs + 100}ms`,
    );
    assert.equal(document.documentElement.classList.contains('sst-busy'), true);
    restore();
  } finally {
    cleanup();
  }
});
