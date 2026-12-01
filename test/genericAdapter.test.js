import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the composition root is what production does; it must pull in the
// generic adapter without requiring any CSS (app.js is CSS-free by design).
import '../src/app.js';
import { getSiteById } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const { document, cleanup } = loadFixture('generic/post');
after(cleanup);

const generic = getSiteById('generic');

/** Collapse runs of whitespace the way the helpers do. */
function collapse(value) {
  return String(value).replace(/\s+/g, ' ').trim();
}

test('importing app.js registers the opt-in generic adapter', () => {
  assert.ok(generic, 'src/app.js must import src/sites/generic.js');
  assert.equal(getSiteById('generic').id, 'generic');
  assert.equal(generic.name, 'Generic');
  assert.deepEqual(generic.hosts, []);
  assert.equal(generic.match(new URL('https://anything.example/')), true);
  assert.equal(generic.containerSelector, 'main, [role="main"]');
});

test('findPosts returns the main article', () => {
  const posts = generic.findPosts(document);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].tagName, 'ARTICLE');
  assert.equal(posts[0], document.querySelector('article'));
});

test('getUrl prefers the in-post bookmark permalink', () => {
  const post = generic.findPosts(document)[0];
  assert.equal(generic.getUrl(post), 'https://example.org/story/42');
});

test('getTitle reads the post heading', () => {
  const post = generic.findPosts(document)[0];
  assert.equal(generic.getTitle(post), "The lighthouse keeper's last winter");
});

test('getAuthor reads the rel=author byline', () => {
  const post = generic.findPosts(document)[0];
  assert.deepEqual(generic.getAuthor(post), { name: 'Mira Vale', handle: '' });
});

test('getText joins the paragraph texts with a space', () => {
  const post = generic.findPosts(document)[0];
  const expected = Array.from(post.querySelectorAll('p'))
    .map((paragraph) => collapse(paragraph.textContent))
    .join(' ');
  const text = generic.getText(post);
  assert.equal(text, expected);
  assert.ok(text.startsWith('The lighthouse had stood'));
  assert.ok(!text.includes("The lighthouse keeper's last winter"));
});

test('getMedia returns the absolute image URL with its alt text', () => {
  const post = generic.findPosts(document)[0];
  assert.deepEqual(generic.getMedia(post), [
    { src: 'https://example.org/media/hero.png', alt: 'Hero', type: 'image' },
  ]);
});

test('getMountPoint finds the in-post share bar', () => {
  const post = generic.findPosts(document)[0];
  assert.equal(generic.getMountPoint(post), post.querySelector('.share-bar'));
});

test('getCaptureNode is the post itself and the theme comes from pageTheme', () => {
  const post = generic.findPosts(document)[0];
  assert.equal(generic.getCaptureNode(post), post);
  assert.equal(generic.getTheme(post), 'light');
  assert.deepEqual(generic.hideDuringCapture, ['.share-bar', '[class*="cookie"]']);
});

test('findPosts skips short articles, caps at five and sorts longest first', () => {
  const container = document.createElement('div');
  for (let i = 0; i < 7; i += 1) {
    const article = document.createElement('article');
    article.textContent = 'x'.repeat(210 + i);
    container.append(article);
  }
  const short = document.createElement('article');
  short.textContent = 'Too short to be a post.';
  container.append(short);

  const posts = generic.findPosts(container);
  assert.equal(posts.length, 5);
  assert.ok(!posts.includes(short));
  assert.deepEqual(
    posts.map((post) => post.textContent.length),
    [216, 215, 214, 213, 212],
  );
});

test('findPosts deduplicates nested articles', () => {
  const container = document.createElement('div');
  const outer = document.createElement('article');
  const inner = document.createElement('article');
  inner.textContent = 'n'.repeat(220);
  const filler = document.createElement('p');
  filler.textContent = 'f'.repeat(240);
  outer.append(filler, inner);
  container.append(outer);

  const posts = generic.findPosts(container);
  assert.equal(posts.length, 1);
  assert.equal(posts[0], outer);
});

test('findPosts and other methods are total on a missing root', () => {
  assert.deepEqual(generic.findPosts(null), []);
  assert.equal(generic.getUrl(null), 'https://example.org/story/42');
  assert.equal(generic.getTitle(null), 'Fallback page title');
  assert.deepEqual(generic.getAuthor(null), { name: '', handle: '' });
  assert.equal(generic.getText(null), '');
  assert.deepEqual(generic.getMedia(null), []);
  assert.equal(generic.getMountPoint(null), null);
  assert.equal(generic.getCaptureNode(null), null);
});

test('getMedia rejects a 50x50 image and accepts an unknown-size image', () => {
  const post = document.createElement('article');
  const small = document.createElement('img');
  small.setAttribute('src', '/media/small.png');
  small.setAttribute('alt', 'Small');
  small.setAttribute('width', '50');
  small.setAttribute('height', '50');
  const unknown = document.createElement('img');
  unknown.setAttribute('src', '/media/unknown.png');
  unknown.setAttribute('alt', 'Unknown');
  post.append(small, unknown);

  const media = generic.getMedia(post);
  assert.deepEqual(media, [
    { src: 'https://example.org/media/unknown.png', alt: 'Unknown', type: 'image' },
  ]);
});

test('getMedia treats a zero axis as unknown and only rejects known-small sizes', () => {
  const post = document.createElement('article');

  /** Append an image with the given declared size and return its element. */
  function addImage(src, attributes) {
    const image = document.createElement('img');
    image.setAttribute('src', src);
    for (const [name, value] of Object.entries(attributes)) image.setAttribute(name, value);
    post.append(image);
    return image;
  }

  addImage('/media/width-only.png', { width: '640' });
  addImage('/media/height-only.png', { height: '480' });
  addImage('/media/boundary.png', { width: '120', height: '120' });
  addImage('/media/small-width.png', { width: '50' });
  addImage('/media/small-height.png', { height: '50' });

  assert.deepEqual(
    generic.getMedia(post).map((entry) => entry.src),
    [
      'https://example.org/media/width-only.png',
      'https://example.org/media/height-only.png',
      'https://example.org/media/boundary.png',
    ],
  );
});
