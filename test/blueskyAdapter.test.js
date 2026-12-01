import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is what registers it:
import '../src/sites/bluesky.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const { document, cleanup } = loadFixture('bluesky/feed');
after(cleanup);

const bluesky = getSiteById('bluesky');

function feedPosts() {
  return bluesky.findPosts(document);
}

test('registers and resolves on bsky.app and www.bsky.app', () => {
  assert.ok(bluesky, 'importing src/sites/bluesky.js must register the adapter');
  assert.equal(bluesky.id, 'bluesky');
  assert.equal(bluesky.name, 'Bluesky');
  assert.deepEqual(bluesky.hosts, ['bsky.app']);
  assert.equal(bluesky.containerSelector, 'main, [role="main"]');

  assert.equal(resolveSite({ hostname: 'bsky.app', href: 'https://bsky.app/' }).id, 'bluesky');
  assert.equal(
    resolveSite({ hostname: 'www.bsky.app', href: 'https://www.bsky.app/' }).id,
    'bluesky',
  );
});

test('findPosts returns the two feed items and resolvePost walks up to one', () => {
  const posts = feedPosts();
  assert.equal(posts.length, 2);
  for (const post of posts) {
    assert.ok(post.matches('[data-testid="feedItem"]'));
  }

  const text = posts[0].querySelector('[data-testid="postText"]');
  assert.equal(bluesky.resolvePost(text), posts[0]);
});

test('getUrl builds the permalink from the in-post /post/ link', () => {
  const posts = feedPosts();
  assert.equal(
    bluesky.getUrl(posts[0]),
    'https://bsky.app/profile/ann.bsky.social/post/3kabc',
  );
  assert.equal(
    bluesky.getUrl(posts[1]),
    'https://bsky.app/profile/bob.example/post/3kdef',
  );
});

test('getText reads the postText block', () => {
  const posts = feedPosts();
  assert.equal(
    bluesky.getText(posts[0]),
    'The tide pools at low water are the best part of the harbour at first light.',
  );
  assert.equal(bluesky.getText(posts[1]), 'Morning fog over the harbour, again.');
});

test('getAuthor reads the bare handle and adds @ to the handle field', () => {
  const posts = feedPosts();
  assert.deepEqual(bluesky.getAuthor(posts[0]), {
    name: 'ann.bsky.social',
    handle: '@ann.bsky.social',
  });
});

test('getMedia returns only the absolute embed image, never the avatar', () => {
  const posts = feedPosts();
  assert.deepEqual(bluesky.getMedia(posts[0]), [
    {
      src: 'https://cdn.bsky.app/img/feed_fullsize/plain/abc@jpeg',
      alt: 'Tide pools',
      type: 'image',
    },
  ]);
  assert.deepEqual(bluesky.getMedia(posts[1]), []);
});

test('mount, capture, title, theme and hidden chrome', () => {
  const posts = feedPosts();
  assert.equal(
    bluesky.getMountPoint(posts[0]),
    posts[0].querySelector('[data-testid="postActionRow"]'),
  );
  assert.equal(bluesky.getCaptureNode(posts[0]), posts[0]);
  assert.equal(bluesky.getTitle(posts[0]), '');
  assert.equal(bluesky.getTheme(posts[0]), 'light');
  assert.deepEqual(bluesky.hideDuringCapture, [
    '[data-testid="feedItemPinnedMarker"]',
    '[data-testid="postLabels"]',
  ]);
});

test('methods are total on a missing post', () => {
  assert.equal(bluesky.getUrl(null), '');
  assert.equal(bluesky.getText(null), '');
  assert.deepEqual(bluesky.getAuthor(null), { name: '', handle: '' });
  assert.deepEqual(bluesky.getMedia(null), []);
  assert.equal(bluesky.getMountPoint(null), null);
  assert.equal(bluesky.getCaptureNode(null), null);
  assert.equal(bluesky.resolvePost(null), null);
  assert.deepEqual(bluesky.findPosts(null), []);
});

test('the permalink fixture also contains two outermost feed items', () => {
  const permalink = loadFixture('bluesky/post');
  try {
    const posts = bluesky.findPosts(permalink.document);
    assert.equal(posts.length, 2);
    assert.equal(
      bluesky.getUrl(posts[0]),
      'https://bsky.app/profile/ann.bsky.social/post/3kabc',
    );
  } finally {
    permalink.cleanup();
  }
});
