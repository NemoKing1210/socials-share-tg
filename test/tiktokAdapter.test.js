import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter module is what production does; it must register the
// TikTok adapter as a side effect.
import '../src/sites/tiktok.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const videoPage = loadFixture('tiktok/video');
after(() => videoPage.cleanup());

const tiktok = getSiteById('tiktok');

/**
 * Run `fn` against a freshly loaded fixture and clean the globals up after.
 *
 * @param {string} name fixture path under test/fixtures/
 * @param {(page: { document: Document }) => void} fn
 */
function withFixture(name, fn) {
  const page = loadFixture(name);
  try {
    fn(page);
  } finally {
    page.cleanup();
  }
}

test('registers the TikTok adapter', () => {
  assert.ok(tiktok, 'src/sites/tiktok.js must register the adapter');
  assert.equal(tiktok.id, 'tiktok');
  assert.equal(tiktok.name, 'TikTok');
  assert.deepEqual(tiktok.hosts, ['tiktok.com']);
  assert.equal(tiktok.containerSelector, 'main, [data-e2e="recommend-list"]');
});

test('resolves tiktok.com and its subdomains', () => {
  for (const hostname of ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']) {
    assert.equal(resolveSite({ hostname })?.id, 'tiktok', hostname);
  }
});

test('video: findPosts returns the browse-video container', () => {
  const posts = tiktok.findPosts(videoPage.document);
  assert.equal(posts.length, 1);
  assert.equal(posts[0], videoPage.document.querySelector('[data-e2e="browse-video"]'));
});

test('video: getUrl comes from the canonical link', () => {
  const post = tiktok.findPosts(videoPage.document)[0];
  assert.equal(
    tiktok.getUrl(post),
    'https://www.tiktok.com/@ann_dev/video/7300000000000000001',
  );
});

test('video: text and author come from the browse markers', () => {
  const post = tiktok.findPosts(videoPage.document)[0];
  assert.equal(tiktok.getText(post), 'A caption');
  assert.deepEqual(tiktok.getAuthor(post), { name: 'ann_dev', handle: 'ann_dev' });
});

test('video: getMedia returns the poster frame as an image entry', () => {
  const post = tiktok.findPosts(videoPage.document)[0];
  assert.deepEqual(tiktok.getMedia(post), [
    { src: 'https://p16-sign.example/cover.jpg', alt: '', type: 'image' },
  ]);
});

test('video: mount point sits in the share bar container and capture node is the video', () => {
  const post = tiktok.findPosts(videoPage.document)[0];
  const shareBar = post.querySelector('[data-e2e="share-bar"]');
  const mount = tiktok.getMountPoint(post);
  assert.ok(mount, 'a mount point is required');
  assert.equal(mount, shareBar.parentElement);
  assert.ok(mount.contains(shareBar));
  assert.equal(tiktok.getCaptureNode(post), post);
  assert.equal(tiktok.getTheme(post), 'light');
});

test('video: hideDuringCapture removes the video controls and action bar', () => {
  assert.deepEqual(tiktok.hideDuringCapture, [
    '[data-e2e="browse-video-controls"]',
    '[class*="DivVideoControlContainer"]',
    '[class*="DivActionBar"]',
  ]);
});

test('feed: findPosts returns the recommend list items', () => {
  withFixture('tiktok/feed', ({ document }) => {
    const posts = tiktok.findPosts(document);
    assert.equal(posts.length, 2);
    assert.deepEqual(posts, Array.from(
      document.querySelectorAll('[data-e2e="recommend-list-item-container"]'),
    ));
  });
});

test('feed: card fields come from the card markup', () => {
  withFixture('tiktok/feed', ({ document }) => {
    const [first, second] = tiktok.findPosts(document);

    assert.equal(
      tiktok.getUrl(first),
      'https://www.tiktok.com/@creator_one/video/7300000000000000002',
    );
    assert.equal(tiktok.getText(first), 'First feed caption');
    assert.equal(tiktok.getAuthor(first).name, 'creator_one');
    assert.deepEqual(tiktok.getMedia(first), [
      { src: 'https://p16-sign.example/feed-1.jpg', alt: 'First feed caption', type: 'image' },
    ]);
    assert.equal(tiktok.getMedia(second)[0].src, 'https://www.tiktok.com/feed-2.jpg');
    assert.equal(tiktok.getCaptureNode(first), first);
  });
});
