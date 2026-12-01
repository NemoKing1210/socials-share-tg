import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is what registers it:
import '../src/sites/mastodon.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const { document, cleanup } = loadFixture('mastodon/post');
after(cleanup);

const mastodon = getSiteById('mastodon');

function topLevelPost() {
  return mastodon.findPosts(document)[0];
}

test('registers with no host list and a live generator check', () => {
  assert.ok(mastodon, 'importing src/sites/mastodon.js must register the adapter');
  assert.equal(mastodon.id, 'mastodon');
  assert.equal(mastodon.name, 'Mastodon');
  assert.deepEqual(mastodon.hosts, []);
  assert.equal(mastodon.containerSelector, '.column main, main, #mastodon');

  assert.equal(mastodon.match({ hostname: 'mastodon.social' }), true);
  assert.equal(
    resolveSite({ hostname: 'mastodon.social', href: 'https://mastodon.social/' }).id,
    'mastodon',
  );
});

test('match is false once the generator meta is removed, and true again after restore', () => {
  const meta = document.querySelector('meta[name="generator"]');
  assert.ok(meta);
  meta.remove();
  try {
    assert.equal(mastodon.match({ hostname: 'mastodon.social' }), false);
  } finally {
    document.head.append(meta);
  }
  assert.equal(mastodon.match({ hostname: 'mastodon.social' }), true);
});

test('match never throws when the document is missing', () => {
  const original = globalThis.document;
  delete globalThis.document;
  try {
    assert.equal(mastodon.match({ hostname: 'mastodon.social' }), false);
  } finally {
    globalThis.document = original;
  }
  assert.equal(globalThis.document, original);
});

test('findPosts returns the top-level status and drops the nested reblog', () => {
  const posts = mastodon.findPosts(document);
  const reblog = document.querySelector('.status.reblog');
  assert.ok(reblog);

  assert.equal(posts.length, 1);
  assert.equal(posts[0], document.querySelector('.column main > .status'));
  assert.equal(posts[0].contains(reblog), true);
  assert.equal(posts.includes(reblog), false);
});

test('getUrl reads the relative-time permalink', () => {
  assert.equal(mastodon.getUrl(topLevelPost()), 'https://mastodon.social/@ann/123');
});

test('getText reads the status content and ignores the nested boost text', () => {
  const post = topLevelPost();
  assert.equal(
    mastodon.getText(post),
    'The tide pools were full of small wonders this morning.',
  );
  assert.ok(!mastodon.getText(post).includes('Nested boost text'));
});

test('getAuthor reads the display name and the @user@host handle', () => {
  assert.deepEqual(mastodon.getAuthor(topLevelPost()), {
    name: 'Ann Example',
    handle: '@ann@mastodon.social',
  });
});

test('getMedia returns absolute gallery images and skips the reblog media', () => {
  assert.deepEqual(mastodon.getMedia(topLevelPost()), [
    {
      src: 'https://files.mastodon.social/media/tide-pools.jpg',
      alt: 'Tide pool',
      type: 'image',
    },
  ]);
});

test('mount, capture, title, theme and hidden chrome', () => {
  const post = topLevelPost();
  assert.equal(mastodon.getMountPoint(post), post.querySelector('.status__action-bar'));
  assert.equal(mastodon.getCaptureNode(post), post);
  assert.equal(mastodon.getTitle(post), '');
  assert.equal(mastodon.getTheme(post), 'light');
  assert.deepEqual(mastodon.hideDuringCapture, [
    '.status__prepend',
    '.status__relative-time + [class*="thread"]',
    '[class*="poll"]',
  ]);

  const capture = mastodon.getCaptureNode(post);
  assert.ok(!mastodon.getText(capture).includes('Nested boost text'));
});

test('methods are total on a missing post', () => {
  assert.deepEqual(mastodon.findPosts(null), []);
  assert.equal(mastodon.resolvePost(null), null);
  assert.equal(mastodon.getUrl(null), '');
  assert.equal(mastodon.getText(null), '');
  assert.deepEqual(mastodon.getAuthor(null), { name: '', handle: '' });
  assert.deepEqual(mastodon.getMedia(null), []);
  assert.equal(mastodon.getMountPoint(null), null);
  assert.equal(mastodon.getCaptureNode(null), null);
});
