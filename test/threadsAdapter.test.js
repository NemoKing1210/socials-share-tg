import test from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is enough to register it; app.js is not involved.
import '../src/sites/threads.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const threads = getSiteById('threads');

/**
 * Run `fn` against a freshly loaded fixture page and always restore globals.
 *
 * @param {string} name fixture path under test/fixtures
 * @param {(page: { window: Window, document: Document }) => void} fn
 */
function withFixture(name, fn) {
  const page = loadFixture(name);
  try {
    fn(page);
  } finally {
    page.cleanup();
  }
}

test('resolves threads.com, threads.net and the www subdomain', () => {
  for (const hostname of ['threads.com', 'threads.net', 'www.threads.com']) {
    const adapter = resolveSite({ hostname, href: `https://${hostname}/` });
    assert.equal(adapter?.id, 'threads', hostname);
  }
  assert.notEqual(resolveSite({ hostname: 'example.com', href: 'https://example.com/' })?.id, 'threads');
});

test('feed: findPosts returns the outer posts and not the nested reply', () => {
  withFixture('threads/feed', ({ document }) => {
    const posts = threads.findPosts(document);
    assert.equal(posts.length, 2);
    assert.equal(posts[0], document.querySelector('main > article'));
    assert.equal(posts[1].querySelector('[dir="auto"]').textContent, 'A second post from someone else.');

    const reply = document.querySelector('main > article article');
    assert.ok(reply, 'fixture must contain a nested reply article');
    assert.ok(!posts.includes(reply));
  });
});

test('feed: getUrl comes from the time permalink', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    assert.equal(threads.getUrl(post), 'https://www.threads.com/@ann.dev/post/abc');
  });
});

test('feed: getText joins post text blocks and excludes replies', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    const text = threads.getText(post);
    assert.equal(text, 'First line of the post. Second line with some detail.');
    assert.ok(!text.includes('This is the reply text.'));
  });
});

test('feed: getAuthor reads the profile link, not the reply author', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    assert.deepEqual(threads.getAuthor(post), { name: 'ann.dev', handle: '' });
  });
});

test('feed: getMedia returns post-body images and excludes avatars and replies', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    assert.deepEqual(threads.getMedia(post), [
      { src: 'https://cdn.example/threads-post.jpg', alt: 'A photo of the sea', type: 'image' },
    ]);

    const second = threads.findPosts(document)[1];
    assert.deepEqual(threads.getMedia(second), []);
  });
});

test('feed: getMountPoint is the post action bar, not the reply one', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    const ownGroup = post.querySelector(':scope > .post-body > [role="group"]');
    assert.ok(ownGroup, 'fixture must contain the post action bar');
    assert.equal(threads.getMountPoint(post), ownGroup);
    assert.ok(!ownGroup.closest('article article'));
  });
});

test('feed: capture node is the outer article and its text excludes replies', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    const capture = threads.getCaptureNode(post);
    assert.equal(capture, post);
    assert.ok(capture.textContent.includes('First line of the post.'));
    // The nested reply is physically inside the article, but the text the
    // adapter reports for the capture never includes it.
    assert.ok(!threads.getText(capture).includes('This is the reply text.'));
    assert.equal(threads.getTitle(post), '');
    assert.equal(threads.getTheme(post), 'light');
    assert.deepEqual(threads.hideDuringCapture, [
      '[class*="Suggested"]',
      '[aria-label*="More"]',
      'svg[aria-label*="More"]',
    ]);
  });
});

test('post: findPosts returns only the outer post from a reply chain', () => {
  withFixture('threads/post', ({ document }) => {
    const posts = threads.findPosts(document);
    assert.equal(posts.length, 1);
    assert.equal(posts[0], document.querySelector('main > article'));
    const reply = document.querySelector('main > article article');
    assert.ok(reply, 'fixture must contain a reply article');
    assert.ok(!posts.includes(reply));
    assert.ok(!threads.getText(posts[0]).includes('First reply in the chain.'));
  });
});

test('post: text, media, author and URL ignore the reply chain', () => {
  withFixture('threads/post', ({ document }) => {
    const post = threads.findPosts(document)[0];
    assert.equal(threads.getUrl(post), 'https://www.threads.com/@ann.dev/post/abc');
    assert.equal(threads.getText(post), 'The original post, with an image.');
    assert.deepEqual(threads.getAuthor(post), { name: 'ann.dev', handle: '' });
    assert.deepEqual(threads.getMedia(post), [
      { src: 'https://cdn.example/threads-post.jpg', alt: 'A photo of the sea', type: 'image' },
    ]);
    assert.equal(
      threads.getMountPoint(post),
      post.querySelector(':scope > .post-body > [role="group"]'),
    );
  });
});

test('adapter methods are total on missing roots and nodes', () => {
  withFixture('threads/feed', ({ document }) => {
    assert.deepEqual(threads.findPosts(null), []);
    assert.deepEqual(threads.findPosts(document.createTextNode('x')), []);
    assert.equal(threads.getUrl(null), '');
    assert.deepEqual(threads.getAuthor(null), { name: '', handle: '' });
    assert.equal(threads.getText(null), '');
    assert.deepEqual(threads.getMedia(null), []);
    assert.equal(threads.getMountPoint(null), null);
    assert.equal(threads.getCaptureNode(null), null);
    assert.equal(threads.resolvePost(null), null);
  });
});
