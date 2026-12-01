import test from 'node:test';
import assert from 'node:assert/strict';

import '../src/sites/medium.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const medium = getSiteById('medium');

/** Collapse runs of whitespace the way the adapters do. */
function collapse(value) {
  return String(value).replace(/\s+/g, ' ').trim();
}

test('medium registers with its metadata and resolves only medium.com', () => {
  assert.ok(medium, 'importing src/sites/medium.js must register the adapter');
  assert.equal(medium.id, 'medium');
  assert.equal(medium.name, 'Medium');
  assert.deepEqual(medium.hosts, ['medium.com']);
  assert.equal(medium.containerSelector, 'main, article');

  for (const hostname of ['medium.com', 'www.medium.com']) {
    const loc = { hostname, href: `https://${hostname}/` };
    assert.equal(resolveSite(loc)?.id, 'medium', hostname);
  }

  // Custom publications on their own domains are out of 0.1.0.
  const custom = { hostname: 'custom.example', href: 'https://custom.example/@ann/a-story' };
  assert.notEqual(resolveSite(custom)?.id, 'medium');
});

test('findPosts returns the article', () => {
  const { document, cleanup } = loadFixture('medium/article');
  try {
    const posts = medium.findPosts(document);
    assert.equal(posts.length, 1);
    assert.equal(posts[0], document.querySelector('article'));
  } finally {
    cleanup();
  }
});

test('article URL comes from the canonical link', () => {
  const { document, cleanup } = loadFixture('medium/article');
  try {
    const post = medium.findPosts(document)[0];
    assert.equal(medium.getUrl(post), 'https://medium.com/@ann.dev/a-story-abc123');
  } finally {
    cleanup();
  }
});

test('article title, author and body text', () => {
  const { document, cleanup } = loadFixture('medium/article');
  try {
    const post = medium.findPosts(document)[0];

    assert.equal(medium.getTitle(post), 'A story about adapters');
    assert.equal(medium.getAuthor(post).name, 'Ann Dev');
    assert.equal(medium.getAuthor(post).handle, '');

    const expected = Array.from(post.querySelectorAll('p'))
      .map((paragraph) => collapse(paragraph.textContent))
      .filter((text) => text !== '')
      .join(' ');
    assert.equal(medium.getText(post), expected);
    assert.ok(medium.getText(post).startsWith('An adapter is a small object'));
  } finally {
    cleanup();
  }
});

test('getMedia keeps only images at least 200 px wide', () => {
  const { document, cleanup } = loadFixture('medium/article');
  try {
    const post = medium.findPosts(document)[0];
    assert.deepEqual(
      medium.getMedia(post).map((entry) => entry.src),
      ['https://miro.medium.com/v2/hero.png'],
    );
  } finally {
    cleanup();
  }
});

test('getMountPoint targets the read-time/action area', () => {
  const { document, cleanup } = loadFixture('medium/article');
  try {
    const post = medium.findPosts(document)[0];
    const readTime = post.querySelector('[data-testid="storyReadTime"]');

    const mount = medium.getMountPoint(post);
    assert.ok(mount, 'the story actions area is present');
    assert.equal(mount, readTime.parentElement);
    assert.ok(mount.contains(readTime));
    assert.ok(post.contains(mount));
  } finally {
    cleanup();
  }
});

test('capture node is the article and the paywall is hidden while capturing', () => {
  const { document, cleanup } = loadFixture('medium/article');
  try {
    const post = medium.findPosts(document)[0];
    assert.equal(medium.getCaptureNode(post), post);

    const paywall = post.querySelector('.paywall');
    assert.ok(paywall, 'the fixture contains the paywall node');
    assert.ok(
      medium.hideDuringCapture.some((selector) => paywall.matches(selector)),
      'a hideDuringCapture selector must match the paywall fixture node',
    );

    assert.equal(medium.getTheme(post), 'light');
    assert.equal(medium.resolvePost(post.querySelector('h1')), post);
  } finally {
    cleanup();
  }
});

test('medium methods are total on missing or hostile input', () => {
  assert.deepEqual(medium.findPosts(null), []);
  assert.equal(medium.getUrl(null), '');
  assert.equal(medium.getTitle(null), '');
  assert.deepEqual(medium.getAuthor(null), { name: '', handle: '' });
  assert.equal(medium.getText(null), '');
  assert.deepEqual(medium.getMedia(null), []);
  assert.equal(medium.getMountPoint(null), null);
  assert.equal(medium.getCaptureNode(null), null);
});
