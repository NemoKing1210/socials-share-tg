import test from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is enough to register it; app.js is not involved.
import '../src/sites/instagram.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const instagram = getSiteById('instagram');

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

test('resolves instagram.com and its www subdomain', () => {
  for (const hostname of ['instagram.com', 'www.instagram.com']) {
    const adapter = resolveSite({ hostname, href: `https://${hostname}/` });
    assert.equal(adapter?.id, 'instagram', hostname);
  }
  assert.notEqual(resolveSite({ hostname: 'example.com', href: 'https://example.com/' })?.id, 'instagram');
});

test('feed: findPosts returns the articles inside main', () => {
  withFixture('instagram/feed', ({ document }) => {
    const posts = instagram.findPosts(document);
    assert.equal(posts.length, 1);
    assert.equal(posts[0].tagName, 'ARTICLE');
    assert.ok(document.querySelector('main').contains(posts[0]));

    // The lifecycle passes the container itself; the result must not change.
    const fromMain = instagram.findPosts(document.querySelector('main'));
    assert.equal(fromMain.length, 1);
    assert.equal(fromMain[0], posts[0]);
  });
});

test('feed: getUrl comes from the /p/ permalink link', () => {
  withFixture('instagram/feed', ({ document }) => {
    const post = instagram.findPosts(document)[0];
    assert.equal(instagram.getUrl(post), 'https://www.instagram.com/p/CxYz123/');
  });
});

test('feed: getText is the caption and excludes the author profile anchor', () => {
  withFixture('instagram/feed', ({ document }) => {
    const post = instagram.findPosts(document)[0];
    const caption = post.querySelector('.caption');
    assert.ok(caption.querySelector('a[href="/ann.dev/"]'), 'fixture caption must link the author');
    const text = instagram.getText(post);
    assert.equal(text, 'A calm morning by the sea.');
    assert.ok(!text.includes('ann.dev'));
  });
});

test('feed: getAuthor reads the header profile link', () => {
  withFixture('instagram/feed', ({ document }) => {
    const post = instagram.findPosts(document)[0];
    assert.deepEqual(instagram.getAuthor(post), { name: 'ann.dev', handle: '' });
  });
});

test('feed: getMedia returns the absolute post image and excludes the avatar', () => {
  withFixture('instagram/feed', ({ document }) => {
    const post = instagram.findPosts(document)[0];
    assert.deepEqual(instagram.getMedia(post), [
      { src: 'https://cdn.example/post.jpg', alt: 'Post image', type: 'image' },
    ]);
  });
});

test('feed: getMountPoint is inside the action section', () => {
  withFixture('instagram/feed', ({ document }) => {
    const post = instagram.findPosts(document)[0];
    const section = post.querySelector('section');
    const mount = instagram.getMountPoint(post);
    assert.ok(mount);
    assert.ok(section.contains(mount));
    assert.equal(mount.querySelectorAll('button').length >= 2, true);
  });
});

test('feed: capture node, theme and hidden chrome', () => {
  withFixture('instagram/feed', ({ document }) => {
    const post = instagram.findPosts(document)[0];
    assert.equal(instagram.getCaptureNode(post), post);
    assert.equal(instagram.getTitle(post), '');
    assert.equal(instagram.getTheme(post), 'light');
    assert.deepEqual(instagram.hideDuringCapture, [
      '[aria-label="More options"]',
      '[aria-label*="Ещё"]',
      '[class*="Suggested"]',
    ]);
  });
});

test('post: getMedia returns the carousel slides in order', () => {
  withFixture('instagram/post', ({ document }) => {
    const post = instagram.findPosts(document)[0];
    assert.deepEqual(instagram.getMedia(post), [
      { src: 'https://cdn.example/slide-1.jpg', alt: 'Slide 1', type: 'image' },
      { src: 'https://cdn.example/slide-2.jpg', alt: 'Slide 2', type: 'image' },
    ]);
  });
});

test('post: getUrl comes from the p/reel permalink link', () => {
  withFixture('instagram/post', ({ document }) => {
    const post = instagram.findPosts(document)[0];
    assert.equal(instagram.getUrl(post), 'https://www.instagram.com/p/CxYz123/');
  });
});

test('getUrl falls back to a reel link when no /p/ link exists', () => {
  withFixture('instagram/feed', ({ document }) => {
    const post = document.createElement('article');
    const link = document.createElement('a');
    link.setAttribute('href', '/reel/AbCdEf/');
    post.append(link);
    assert.equal(instagram.getUrl(post), 'https://www.instagram.com/reel/AbCdEf/');
  });
});

test('getMedia picks the largest srcset entry when src is absent', () => {
  withFixture('instagram/feed', ({ document }) => {
    const post = document.createElement('article');
    const media = document.createElement('div');
    media.className = 'media-container';
    const image = document.createElement('img');
    image.setAttribute(
      'srcset',
      'https://cdn.example/small.jpg 320w, https://cdn.example/large.jpg 1280w, https://cdn.example/medium.jpg 640w',
    );
    image.setAttribute('alt', 'Srcset only');
    media.append(image);
    post.append(media);

    assert.deepEqual(instagram.getMedia(post), [
      { src: 'https://cdn.example/large.jpg', alt: 'Srcset only', type: 'image' },
    ]);
  });
});

test('live feed: section action row made of role=button controls', () => {
  withFixture('instagram/live-feed', ({ document }) => {
    const posts = instagram.findPosts(document);
    assert.equal(posts.length, 1);

    const post = posts[0];
    assert.equal(instagram.getUrl(post), 'https://www.instagram.com/p/Live123/');
    assert.deepEqual(instagram.getAuthor(post), { name: 'ann.dev', handle: '' });
    assert.equal(instagram.getText(post), 'A live caption.');
    assert.deepEqual(instagram.getMedia(post), [
      {
        src: 'https://scontent.cdninstagram.com/v/t51.82787-15/post.jpg',
        alt: 'Photo by Ann',
        type: 'image',
      },
    ]);

    const mount = instagram.getMountPoint(post);
    assert.equal(mount.getAttribute('role'), 'button');
    assert.ok(mount.querySelector('svg[aria-label="Поделиться"]'));
  });
});

test('adapters methods are total on missing roots and nodes', () => {
  withFixture('instagram/feed', ({ document }) => {
    assert.deepEqual(instagram.findPosts(null), []);
    assert.deepEqual(instagram.findPosts(document.createTextNode('x')), []);
    assert.equal(instagram.getUrl(null), '');
    assert.deepEqual(instagram.getAuthor(null), { name: '', handle: '' });
    assert.equal(instagram.getText(null), '');
    assert.deepEqual(instagram.getMedia(null), []);
    assert.equal(instagram.getMountPoint(null), null);
    assert.equal(instagram.getCaptureNode(null), null);
    assert.equal(instagram.resolvePost(null), null);
  });
});
