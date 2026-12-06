import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is what registers it:
import '../src/sites/bluesky.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const { document, cleanup } = loadFixture('bluesky/feed');
after(cleanup);

const bluesky = getSiteById('bluesky');
const POST_SELECTOR =
  '[data-testid^="feedItem-by-"], article[data-testid^="feedItem"]';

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

test('findPosts returns the two outermost feed items and drops the quoted post', () => {
  const posts = feedPosts();
  assert.equal(posts.length, 2);
  for (const post of posts) {
    assert.ok(post.matches(POST_SELECTOR), 'every post must match the shared root selector');
  }

  // Both live spellings of the root are covered: an anchor feed-item Link and
  // an article carrying the same marker.
  assert.equal(posts[0].matches('a[data-testid^="feedItem-by-"]'), true);
  assert.equal(posts[1].matches('article[data-testid^="feedItem"]'), true);

  const quoted = posts[1].querySelector(
    'article[data-testid="feedItem-by-carol.example"]',
  );
  assert.ok(quoted, 'the fixture must contain a nested quoted post');
  assert.equal(posts.includes(quoted), false);
});

test('findPosts and resolvePost use the same post roots', () => {
  const posts = feedPosts();

  const text = posts[0].querySelector('[data-testid="postText"]');
  assert.equal(bluesky.resolvePost(text), posts[0]);

  const quoted = posts[1].querySelector(
    'article[data-testid="feedItem-by-carol.example"]',
  );
  const quotedText = quoted.querySelector('[data-testid="postText"]');
  assert.equal(bluesky.resolvePost(quotedText), quoted);
});

test('getUrl prefers the own timestamp link and ignores the quoted permalink', () => {
  const posts = feedPosts();

  // The anchor feed item has no timestamp anchor inside it, so the URL is
  // built from its own handle and rkey.
  assert.equal(
    bluesky.getUrl(posts[0]),
    'https://bsky.app/profile/ann.bsky.social/post/3kabc',
  );
  // The article feed item has its own timestamp link plus a quoted post whose
  // link points at a different author and rkey.
  assert.equal(
    bluesky.getUrl(posts[1]),
    'https://bsky.app/profile/bob.example/post/3kdef',
  );
});

test('getText reads the outer postText and never the quoted post', () => {
  const posts = feedPosts();
  assert.equal(
    bluesky.getText(posts[0]),
    'The tide pools at low water are the best part of the harbour at first light.',
  );
  assert.equal(bluesky.getText(posts[1]), 'Morning fog over the harbour, again.');
  assert.ok(!bluesky.getText(posts[1]).includes('Quoted text'));
});

test('getAuthor keeps the display name separate from the handle', () => {
  const posts = feedPosts();
  assert.deepEqual(bluesky.getAuthor(posts[0]), {
    name: 'Ann Example',
    handle: '@ann.bsky.social',
  });
  // No display name in the byline: the handle is the fallback name.
  assert.deepEqual(bluesky.getAuthor(posts[1]), {
    name: 'bob.example',
    handle: '@bob.example',
  });
});

test('getMedia returns only the outer embed image, never avatars or quoted images', () => {
  const posts = feedPosts();
  assert.deepEqual(bluesky.getMedia(posts[0]), [
    {
      src: 'https://cdn.bsky.app/img/feed_fullsize/plain/abc@jpeg',
      alt: 'Tide pools',
      type: 'image',
    },
  ]);
  // The only embed image belongs to the quoted post.
  assert.deepEqual(bluesky.getMedia(posts[1]), []);
});

test('getMountPoint is the parent of the outer post action controls', () => {
  const posts = feedPosts();

  assert.equal(
    bluesky.getMountPoint(posts[0]),
    posts[0].querySelector('[data-testid="postControls"]'),
  );

  // The quoted post's controls appear first in document order; the mount point
  // must still be the outer row.
  const quoted = posts[1].querySelector(
    'article[data-testid="feedItem-by-carol.example"]',
  );
  assert.ok(quoted.querySelector('[data-testid="replyBtn"]'));
  const outerRow = posts[1].querySelector(':scope > [data-testid="postControls"]');
  assert.ok(outerRow);
  assert.equal(bluesky.getMountPoint(posts[1]), outerRow);
});

test('mount, capture, title, theme and hidden chrome', () => {
  const posts = feedPosts();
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

test('live feed: the feed item is a div[role=link], not an anchor', () => {
  const live = loadFixture('bluesky/live-feed');
  try {
    const posts = bluesky.findPosts(live.document);
    assert.equal(posts.length, 1);

    const post = posts[0];
    assert.equal(post.tagName, 'DIV');
    assert.equal(post.getAttribute('data-testid'), 'feedItem-by-ann.bsky.social');
    assert.deepEqual(bluesky.getAuthor(post), { name: 'Ann', handle: '@ann.bsky.social' });
    assert.equal(bluesky.getText(post), 'A live Bluesky post.');
    assert.equal(
      bluesky.getUrl(post),
      'https://bsky.app/profile/ann.bsky.social/post/3kabc',
    );
    assert.equal(
      bluesky.getMountPoint(post),
      post.querySelector('[data-testid="replyBtn"]').parentElement,
    );
    assert.deepEqual(bluesky.getMedia(post), [], 'the avatar is not post media');
    assert.equal(bluesky.resolvePost(post.querySelector('[data-testid="postText"]')), post);
  } finally {
    live.cleanup();
  }
});
