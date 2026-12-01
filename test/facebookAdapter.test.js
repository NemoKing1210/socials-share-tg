import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is what registers it; production imports it from the
// composition root. Tests import it directly so they cover one adapter.
import '../src/sites/facebook.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const facebook = getSiteById('facebook');

const feed = loadFixture('facebook/feed');
after(feed.cleanup);

/** Both feed articles, as the adapter sees them. */
function posts() {
  return facebook.findPosts(feed.document);
}

test('registers the facebook adapter with its contract fields', () => {
  assert.ok(facebook, 'importing src/sites/facebook.js must register the adapter');
  assert.equal(facebook.id, 'facebook');
  assert.equal(facebook.name, 'Facebook');
  assert.deepEqual(facebook.hosts, ['facebook.com']);
  assert.equal(facebook.containerSelector, '[role="feed"], [role="main"]');
  assert.ok(Array.isArray(facebook.hideDuringCapture));
  assert.ok(facebook.hideDuringCapture.some((selector) => selector.includes('role="button"')));
});

test('resolves facebook.com and its subdomains', () => {
  for (const hostname of ['facebook.com', 'www.facebook.com', 'm.facebook.com']) {
    const resolved = resolveSite({ hostname, href: `https://${hostname}/` });
    assert.equal(resolved?.id, 'facebook', hostname);
  }
  assert.equal(resolveSite({ hostname: 'example.com', href: 'https://example.com/' }), null);
});

test('findPosts returns the two role=article posts', () => {
  const articles = feed.document.querySelectorAll('[role="article"]');
  assert.equal(articles.length, 2);
  assert.deepEqual(posts(), Array.from(articles));
});

test('getUrl reads the posts permalink and resolves it absolutely', () => {
  assert.equal(facebook.getUrl(posts()[0]), 'https://www.facebook.com/ann.dev/posts/123');
  assert.equal(facebook.getUrl(posts()[1]), 'https://www.facebook.com/ivan.petrov/posts/456');
});

test('getText strips the trailing See more / Ещё control', () => {
  assert.equal(facebook.getText(posts()[0]), 'Hello from Ann.');
  assert.equal(facebook.getText(posts()[1]), 'Привет, друзья!');
});

test('getText fallback skips the author header when data-ad-preview is absent', () => {
  const article = posts()[1];
  assert.equal(article.querySelector('[data-ad-preview="message"]'), null);
  assert.ok(article.querySelector('header [dir="auto"]'), 'fixture must carry an author dir="auto"');
  const text = facebook.getText(article);
  assert.equal(text, 'Привет, друзья!');
  assert.ok(!text.includes('Иван Петров'));
});

test('getAuthor reads the profile link name', () => {
  assert.deepEqual(facebook.getAuthor(posts()[0]), { name: 'Ann Dev', handle: '' });
  assert.deepEqual(facebook.getAuthor(posts()[1]), { name: 'Иван Петров', handle: '' });
});

test('getMedia returns the absolute photo URL', () => {
  assert.deepEqual(facebook.getMedia(posts()[0]), [
    { src: 'https://scontent.example/photo1.jpg', alt: "Ann's photo", type: 'image' },
  ]);
  assert.deepEqual(facebook.getMedia(posts()[1]), []);
});

test('getMountPoint is the share button parent, for both languages', () => {
  const [first, second] = posts();
  const share = first.querySelector('[aria-label="Share"]');
  assert.equal(facebook.getMountPoint(first), share.parentElement);
  const shareRu = second.querySelector('[aria-label="Поделиться"]');
  assert.equal(facebook.getMountPoint(second), shareRu.parentElement);
});

test('getCaptureNode is the article and getTheme follows pageTheme', () => {
  const article = posts()[0];
  assert.equal(facebook.getCaptureNode(article), article);
  assert.equal(facebook.getTheme(article), 'light');
});

test('the permalink fixture exposes the post link', () => {
  const post = loadFixture('facebook/post');
  try {
    const [article] = facebook.findPosts(post.document);
    assert.ok(article);
    assert.ok(article.querySelector('a[href*="/posts/123"]'));
    assert.equal(facebook.getUrl(article), 'https://www.facebook.com/ann.dev/posts/123');
    assert.equal(facebook.getText(article), 'A permalink post on Facebook.');
  } finally {
    post.cleanup();
  }
});

test('every method is total on missing input', () => {
  assert.deepEqual(facebook.findPosts(null), []);
  assert.equal(facebook.resolvePost(null), null);
  assert.equal(facebook.getUrl(null), '');
  assert.equal(facebook.getTitle(null), '');
  assert.deepEqual(facebook.getAuthor(null), { name: '', handle: '' });
  assert.equal(facebook.getText(null), '');
  assert.deepEqual(facebook.getMedia(null), []);
  assert.equal(facebook.getMountPoint(null), null);
  assert.equal(facebook.getCaptureNode(null), null);
  assert.equal(facebook.getTheme(null), 'light');
});
