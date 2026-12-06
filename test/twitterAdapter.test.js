import test from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter module is what registers it; Task 19 adds the same
// import to src/app.js.
import '../src/sites/twitter.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const twitter = getSiteById('twitter');

test('registers the twitter adapter and resolves x.com and twitter.com hosts', () => {
  assert.ok(twitter, 'importing src/sites/twitter.js must register the adapter');
  assert.equal(twitter.id, 'twitter');
  assert.equal(twitter.name, 'X (Twitter)');
  assert.deepEqual(twitter.hosts, ['x.com', 'twitter.com']);
  assert.equal(twitter.containerSelector, 'main, [role="main"]');
  assert.equal(twitter.shadow, false);

  for (const loc of [
    { hostname: 'x.com', href: 'https://x.com/a/status/1' },
    { hostname: 'twitter.com', href: 'https://twitter.com/a/status/1' },
    { hostname: 'www.x.com', href: 'https://www.x.com/a/status/1' },
  ]) {
    assert.equal(resolveSite(loc)?.id, 'twitter', `expected ${loc.hostname} to resolve`);
  }
});

test('permalink: reads the outer post, its author, text, media and mount point', () => {
  const { document, cleanup, window } = loadFixture('twitter/permalink');
  try {
    const post = twitter.findPosts(document)[0];
    assert.ok(post, 'the permalink fixture has a post');
    assert.equal(twitter.resolvePost(post.querySelector('[data-testid="tweetText"]')), post);

    assert.equal(twitter.getUrl(post), window.location.href);
    assert.equal(twitter.getUrl(post), 'https://x.com/ann_dev/status/1900000000000000001');

    const text = twitter.getText(post);
    assert.ok(text.includes('Shipped the new share flow today'));
    assert.ok(text.includes('#userscript'));
    assert.ok(!text.includes('Ann Dev'), 'the author name is not part of the body text');

    assert.deepEqual(twitter.getAuthor(post), { name: 'Ann Dev', handle: '@ann_dev' });

    assert.deepEqual(twitter.getMedia(post), [
      {
        src: 'https://pbs.twimg.com/media/GHxExample123.jpg?name=small&format=jpg',
        alt: 'A laptop screen showing a diff of the new share flow',
        type: 'image',
      },
    ]);

    const group = post.querySelector('[role="group"]');
    const mount = twitter.getMountPoint(post);
    assert.ok(mount, 'the post has a mount point');
    assert.ok(group.contains(mount), 'the mount point lives in the action group');

    assert.equal(twitter.getCaptureNode(post), post);
    assert.equal(twitter.getTitle(post), '');
    assert.equal(twitter.getTheme(post), 'light');
  } finally {
    cleanup();
  }
});

test('quote: captures the outer post including the quoted text', () => {
  const { document, cleanup, window } = loadFixture('twitter/quote');
  try {
    const post = twitter.findPosts(document)[0];
    assert.ok(post, 'the quote fixture has an outer post');

    assert.equal(twitter.getUrl(post), window.location.href);
    assert.equal(twitter.getUrl(post), 'https://x.com/ann_dev/status/1900000000000000002');

    const capture = twitter.getCaptureNode(post);
    assert.equal(capture, post);
    assert.ok(capture.textContent.includes('Worth reading'));
    assert.ok(
      capture.textContent.includes('every selector we verified against live X markup'),
      'the quoted post is part of the captured post',
    );

    const outerGroup = Array.from(post.querySelectorAll('[role="group"]'))
      .find((group) => group.closest('article[data-testid="tweet"]') === post);
    const mount = twitter.getMountPoint(post);
    assert.ok(mount);
    assert.equal(mount, outerGroup);
    assert.ok(!post.querySelector('article[data-testid="tweet"]').contains(mount));

    assert.deepEqual(
      twitter.getMedia(post),
      [],
      'the quoted post image is not media of the outer post',
    );
  } finally {
    cleanup();
  }
});

test('timeline: findPosts returns the two outer posts, not the nested quote', () => {
  const { document, cleanup } = loadFixture('twitter/timeline');
  try {
    const container = document.querySelector('main');
    const posts = twitter.findPosts(container);

    assert.equal(posts.length, 2);
    for (const post of posts) {
      assert.equal(post.closest('article[data-testid="tweet"]'), post);
    }

    const texts = posts.map((post) => twitter.getText(post));
    assert.equal(texts[0], 'First timeline post about the release.');
    assert.equal(texts[1], 'Second timeline post with a quote:');

    const nested = document.querySelector('article[data-testid="tweet"] article[data-testid="tweet"]');
    assert.ok(nested, 'the fixture contains a nested quoted post');
    assert.ok(!posts.includes(nested), 'the nested quote is not returned as its own post');
  } finally {
    cleanup();
  }
});

test('hideDuringCapture covers the promoted row, social context and expander chrome', () => {
  assert.ok(Array.isArray(twitter.hideDuringCapture));
  assert.ok(twitter.hideDuringCapture.includes('[data-testid="socialContext"]'));
  assert.ok(twitter.hideDuringCapture.includes('[data-testid="placementTracking"]'));
  assert.ok(twitter.hideDuringCapture.includes('[role="progressbar"]'));
  assert.ok(
    twitter.hideDuringCapture.includes(
      '[data-testid="tweetText"] ~ [data-testid="tweet-text-show-more-link"]',
    ),
  );
});

test('live feed: current article markup without any data-testid hooks', () => {
  const { document, cleanup } = loadFixture('twitter/live-feed');
  try {
    const posts = twitter.findPosts(document);
    assert.equal(posts.length, 2, 'the nested quote is not a post of its own');

    const post = posts[0];
    assert.equal(twitter.getText(post), 'Shipped the new share flow today.');
    assert.ok(!twitter.getText(post).includes('A quoted post body.'), 'quote text stays out');
    assert.deepEqual(twitter.getAuthor(post), { name: 'Ann Dev', handle: '@ann_dev' });
    assert.equal(twitter.getUrl(post), 'https://x.com/ann_dev/status/1900000000000000009');
    assert.deepEqual(twitter.getMedia(post), [
      {
        src: 'https://pbs.twimg.com/media/GHxLive.jpg?name=small',
        alt: 'A diff of the new flow',
        type: 'image',
      },
    ]);

    const ownShare = Array.from(post.querySelectorAll('[data-engagement-action="share"]'))
      .find((share) => share.closest('article') === post);
    assert.ok(ownShare, 'the outer post has its own share control');
    assert.equal(twitter.getMountPoint(post), ownShare);

    const nested = post.querySelector('article');
    assert.ok(nested, 'fixture contains a quoted article');
    assert.equal(twitter.getAuthor(nested).handle, '@quoted_dev');
  } finally {
    cleanup();
  }
});

test('every method is total on a missing post', () => {
  assert.deepEqual(twitter.findPosts(null), []);
  assert.equal(twitter.resolvePost(null), null);
  assert.equal(twitter.getMountPoint(null), null);
  assert.equal(twitter.getUrl(null), '');
  assert.equal(twitter.getTitle(null), '');
  assert.deepEqual(twitter.getAuthor(null), { name: '', handle: '' });
  assert.equal(twitter.getText(null), '');
  assert.deepEqual(twitter.getMedia(null), []);
  assert.equal(twitter.getCaptureNode(null), null);
  assert.equal(twitter.getTheme(null), 'light');
});
