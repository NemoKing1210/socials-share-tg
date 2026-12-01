import test from 'node:test';
import assert from 'node:assert/strict';

import '../src/sites/habr.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const habr = getSiteById('habr');

/** Collapse runs of whitespace the way the adapters do. */
function collapse(value) {
  return String(value).replace(/\s+/g, ' ').trim();
}

test('habr registers with its metadata and resolves its hosts', () => {
  assert.ok(habr, 'importing src/sites/habr.js must register the adapter');
  assert.equal(habr.id, 'habr');
  assert.equal(habr.name, 'Habr');
  assert.deepEqual(habr.hosts, ['habr.com']);
  assert.equal(habr.containerSelector, 'main, #layout, .tm-page');

  for (const hostname of ['habr.com', 'www.habr.com']) {
    const loc = { hostname, href: `https://${hostname}/` };
    assert.equal(resolveSite(loc)?.id, 'habr', hostname);
  }
  assert.notEqual(resolveSite({ hostname: 'example.com', href: 'https://example.com/' })?.id, 'habr');
});

test('feed findPosts returns the article snippets', () => {
  const { document, cleanup } = loadFixture('habr/list');
  try {
    const posts = habr.findPosts(document);
    assert.equal(posts.length, 2);
    assert.deepEqual(posts, Array.from(document.querySelectorAll('article.tm-articles-list__item')));
  } finally {
    cleanup();
  }
});

test('feed snippet URL, title, author, text and capture node', () => {
  const { document, cleanup } = loadFixture('habr/list');
  try {
    const post = habr.findPosts(document)[0];
    const body = post.querySelector('.article-formatted-body');
    assert.ok(body, 'the snippet body container is present');

    assert.equal(habr.getUrl(post), 'https://habr.com/ru/post/700000/');
    assert.equal(habr.getTitle(post), 'Как писать адаптеры сайтов');
    assert.deepEqual(habr.getAuthor(post), { name: 'ann_dev', handle: '' });
    assert.equal(habr.getText(post), collapse(body.textContent));
    assert.equal(habr.getCaptureNode(post), post);
    assert.equal(habr.resolvePost(post.querySelector('.tm-title a')), post);
  } finally {
    cleanup();
  }
});

test('feed media ignores the avatar and reads only the card media container', () => {
  const { document, cleanup } = loadFixture('habr/list');
  try {
    const [avatarOnly, withLeadImage] = habr.findPosts(document);

    assert.ok(
      avatarOnly.querySelector('img[src*="/avatars/"]'),
      'the first card carries the author avatar the adapter must ignore',
    );
    assert.deepEqual(habr.getMedia(avatarOnly), []);

    const media = habr.getMedia(withLeadImage);
    assert.deepEqual(
      media.map((entry) => entry.src),
      ['https://habrastorage.org/r/w780/getpro/habr/post_images/9a/bc/de/9abcdef0123456789.jpg'],
    );
    assert.ok(!media.some((entry) => /\/avatars?\//.test(entry.src)));
  } finally {
    cleanup();
  }
});

test('feed mount point is a descendant of the card', () => {
  const { document, cleanup } = loadFixture('habr/list');
  try {
    const posts = habr.findPosts(document);
    assert.equal(posts.length, 2);

    for (const post of posts) {
      const mount = habr.getMountPoint(post);
      assert.ok(mount, 'the card footer is present');
      assert.ok(post.contains(mount));
    }

    const footer = posts[0].querySelector('.tm-articles-list__item-footer');
    assert.equal(habr.getMountPoint(posts[0]), footer);
    assert.notEqual(habr.getMountPoint(posts[0]), document.querySelector('.tm-footer'));
  } finally {
    cleanup();
  }
});

test('article page findPosts returns the single presenter content root', () => {
  const { document, cleanup } = loadFixture('habr/article');
  try {
    const posts = habr.findPosts(document);
    assert.equal(posts.length, 1);
    const expected = document.querySelector('article.tm-article-presenter__content');
    assert.ok(expected, 'the fixture has the live article root');
    assert.equal(posts[0], expected);
  } finally {
    cleanup();
  }
});

test('article page URL comes from the canonical link', () => {
  const { document, cleanup } = loadFixture('habr/article');
  try {
    const post = habr.findPosts(document)[0];
    assert.equal(habr.getUrl(post), 'https://habr.com/ru/articles/700000/');
  } finally {
    cleanup();
  }
});

test('article page title, author, text, media and mount point', () => {
  const { document, cleanup } = loadFixture('habr/article');
  try {
    const post = habr.findPosts(document)[0];
    const body = post.querySelector('.article-formatted-body');
    assert.ok(body, 'the live article body container is present');
    const controls = post.querySelector(
      '.tm-article-presenter__header .tm-data-icons',
    );
    assert.ok(controls, 'the in-post share/bookmark row is present');

    assert.equal(habr.getTitle(post), 'Как писать адаптеры сайтов');
    assert.deepEqual(habr.getAuthor(post), { name: 'ann_dev', handle: '' });
    assert.equal(habr.getText(post), collapse(body.textContent));

    assert.deepEqual(
      habr.getMedia(post).map((entry) => entry.src),
      ['https://habr.com/img/article.png'],
    );

    const mount = habr.getMountPoint(post);
    assert.ok(mount, 'the article actions are present');
    assert.equal(mount, controls);
    assert.ok(post.contains(mount));
    assert.notEqual(mount, document.querySelector('.tm-footer'));

    assert.equal(habr.getCaptureNode(post), post);
    assert.equal(habr.getTheme(post), 'light');
    assert.ok(Array.isArray(habr.hideDuringCapture));
  } finally {
    cleanup();
  }
});

test('article mount falls back to an in-post region when no action row exists', () => {
  const { document, cleanup } = loadFixture('habr/article');
  try {
    const post = habr.findPosts(document)[0];
    post
      .querySelector('.tm-article-presenter__header .tm-data-icons')
      ?.remove();

    const mount = habr.getMountPoint(post);
    assert.ok(mount, 'the article still has an in-post mount');
    assert.ok(post.contains(mount));
    assert.notEqual(mount, document.querySelector('.tm-footer'));
    assert.equal(mount, post.lastElementChild);
  } finally {
    cleanup();
  }
});

test('habr methods are total on missing or hostile input', () => {
  assert.deepEqual(habr.findPosts(null), []);
  assert.equal(habr.getUrl(null), '');
  assert.equal(habr.getTitle(null), '');
  assert.deepEqual(habr.getAuthor(null), { name: '', handle: '' });
  assert.equal(habr.getText(null), '');
  assert.deepEqual(habr.getMedia(null), []);
  assert.equal(habr.getMountPoint(null), null);
  assert.equal(habr.getCaptureNode(null), null);
});
