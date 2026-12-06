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

test('feed: findPosts returns the root posts and not the sibling replies', () => {
  withFixture('threads/feed', ({ document }) => {
    const posts = threads.findPosts(document);
    assert.equal(posts.length, 2);
    const root = document.querySelector('.thread > article');
    assert.equal(posts[0], root);
    assert.equal(
      posts[1].querySelector('.post-body [dir="auto"]').textContent,
      'A second post from someone else.',
    );

    const reply = document.querySelector('.thread > article + article');
    assert.ok(reply, 'fixture must contain a sibling reply article');
    assert.equal(reply.parentElement, root.parentElement, 'reply must be a sibling of the post');
    assert.ok(!posts.includes(reply));
  });
});

test('feed: getUrl comes from the time permalink', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    assert.equal(threads.getUrl(post), 'https://www.threads.com/@ann.dev/post/abc');
  });
});

test('feed: getText joins post text blocks and excludes the username and replies', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    const text = threads.getText(post);
    assert.equal(text, 'First line of the post. Second line with some detail.');
    assert.ok(!text.includes('ann.dev'), 'the header username must not leak into the text');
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
    const reply = document.querySelector('.thread > article + article');
    const replyGroup = reply.querySelector('[role="group"]');
    assert.ok(ownGroup, 'fixture must contain the post action bar');
    assert.ok(replyGroup, 'fixture must contain the sibling reply action bar');
    assert.equal(threads.getMountPoint(post), ownGroup);
    assert.notEqual(threads.getMountPoint(post), replyGroup);
  });
});

test('feed: capture node is the outer article and contains only itself', () => {
  withFixture('threads/feed', ({ document }) => {
    const post = threads.findPosts(document)[0];
    const capture = threads.getCaptureNode(post);
    assert.equal(capture, post);
    assert.equal(capture.tagName, 'ARTICLE');
    assert.equal(capture.querySelectorAll('article').length, 0, 'capture holds only the post itself');
    assert.ok(capture.textContent.includes('First line of the post.'));
    // Replies are sibling articles, so the captured post's raw text never
    // includes them either.
    assert.ok(!capture.textContent.includes('This is the reply text.'));
    assert.ok(!threads.getText(capture).includes('This is the reply text.'));
    assert.equal(threads.getTitle(post), '');
    assert.equal(threads.getTheme(post), 'light');
    assert.deepEqual(threads.hideDuringCapture, [
      '[class*="Suggested"]',
      '[aria-label*="More"]',
      'svg[aria-label*="More"]',
      'article article',
    ]);
  });
});

test('post: findPosts returns only the root post from a thread of siblings', () => {
  withFixture('threads/post', ({ document }) => {
    const posts = threads.findPosts(document);
    assert.equal(posts.length, 1);
    const root = document.querySelector('.thread > article');
    assert.equal(posts[0], root);
    const replies = document.querySelectorAll('.thread > article + article');
    assert.equal(replies.length, 2, 'fixture must contain sibling reply articles');
    for (const reply of replies) {
      assert.equal(reply.parentElement, root.parentElement, 'replies must be siblings of the post');
      assert.ok(!posts.includes(reply));
    }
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

test('live feed: pressable cards replace articles and role=group actions', () => {
  withFixture('threads/live-feed', ({ document }) => {
    const posts = threads.findPosts(document);
    assert.equal(posts.length, 2, 'a sibling reply card is still a feed item');

    const post = posts[0];
    assert.equal(post.getAttribute('data-pressable-container'), 'true');
    assert.equal(threads.getText(post), 'Live first line. Live second line.');
    assert.ok(!threads.getText(post).includes('2 371'), 'engagement counts are not post text');
    assert.deepEqual(threads.getAuthor(post), { name: 'ann.dev', handle: '' });
    assert.equal(threads.getUrl(post), 'https://www.threads.com/@ann.dev/post/abc');
    assert.deepEqual(threads.getMedia(post), [
      { src: 'https://cdn.example/live.jpg', alt: 'A photo of the sea', type: 'image' },
    ]);

    const share = Array.from(post.querySelectorAll('div[role="button"]'))
      .find((control) => control.textContent.includes('Поделиться'));
    assert.ok(share, 'fixture contains the native share control');
    assert.equal(threads.getMountPoint(post), share);
    assert.equal(threads.resolvePost(share), post);

    const second = posts[1];
    assert.equal(threads.getText(second), 'A reply card in the feed.');
    assert.equal(
      threads.getMountPoint(second),
      second.querySelector('div[role="button"]'),
      'the sibling card gets its own share control',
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
