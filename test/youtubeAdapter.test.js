import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter module is what production does; it must register the
// YouTube adapter as a side effect.
import '../src/sites/youtube.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const watchPage = loadFixture('youtube/watch');
after(() => watchPage.cleanup());

const youtube = getSiteById('youtube');

/** @param {string} id @returns {{ src: string, alt: string, type: 'image' }} */
function maxres(id) {
  return {
    src: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
    alt: '',
    type: 'image',
  };
}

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

test('registers the YouTube adapter', () => {
  assert.ok(youtube, 'src/sites/youtube.js must register the adapter');
  assert.equal(youtube.id, 'youtube');
  assert.equal(youtube.name, 'YouTube');
  assert.deepEqual(youtube.hosts, ['youtube.com']);
  assert.equal(youtube.containerSelector, 'ytd-watch-flexy, #content, main');
});

test('resolves youtube.com and its subdomains', () => {
  for (const hostname of ['youtube.com', 'www.youtube.com', 'm.youtube.com']) {
    assert.equal(resolveSite({ hostname })?.id, 'youtube', hostname);
  }
});

test('watch: findPosts returns the watch container', () => {
  const posts = youtube.findPosts(watchPage.document);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].tagName, 'YTD-WATCH-FLEXY');
  assert.equal(posts[0], watchPage.document.querySelector('ytd-watch-flexy'));
});

test('watch: getUrl returns the canonical URL', () => {
  const post = youtube.findPosts(watchPage.document)[0];
  assert.equal(youtube.getUrl(post), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

test('watch: getUrl falls back to the page URL with the query dropped', () => {
  withFixture('youtube/watch', ({ document }) => {
    document.querySelector('link[rel="canonical"]').remove();
    const post = youtube.findPosts(document)[0];
    assert.equal(youtube.getUrl(post), 'https://www.youtube.com/watch');
  });
});

test('watch: title, author and text', () => {
  const post = youtube.findPosts(watchPage.document)[0];
  assert.equal(youtube.getTitle(post), 'Never Gonna Give You Up');
  assert.deepEqual(youtube.getAuthor(post), { name: 'Rick Astley', handle: 'RickAstley' });
  assert.equal(youtube.getText(post), 'Never Gonna Give You Up');
});

test('watch: getMedia returns the player poster as an image entry', () => {
  const post = youtube.findPosts(watchPage.document)[0];
  assert.deepEqual(youtube.getMedia(post), [maxres('dQw4w9WgXcQ')]);
});

test('watch: getMedia falls back to the maxres thumbnail without a poster', () => {
  withFixture('youtube/watch', ({ document }) => {
    document.querySelector('#player video').removeAttribute('poster');
    const post = youtube.findPosts(document)[0];

    // Canonical link first.
    assert.deepEqual(youtube.getMedia(post), [maxres('dQw4w9WgXcQ')]);

    // Then a watch anchor in #primary; the recommendations in #secondary
    // (aaaaaaaaaaa) must be ignored.
    document.querySelector('link[rel="canonical"]').remove();
    assert.ok(
      document.querySelector('#secondary a[href*="v="]'),
      'the #secondary recommendations must stay in the fixture',
    );
    assert.deepEqual(youtube.getMedia(post), [maxres('dQw4w9WgXcQ')]);

    // Without #primary, still ignore #secondary and fall back to the page URL.
    document.querySelector('#primary').remove();
    assert.deepEqual(youtube.getMedia(post), [maxres('dQw4w9WgXcQ')]);
  });
});

test('watch: the capture node is the video card, not the whole page', () => {
  const post = watchPage.document.querySelector('ytd-watch-flexy');
  const metadata = watchPage.document.querySelector('ytd-watch-metadata');
  const capture = youtube.getCaptureNode(post);

  assert.equal(capture, metadata);
  assert.equal(
    capture.contains(watchPage.document.querySelector('#secondary')),
    false,
    'the recommendations sidebar is not captured',
  );
  assert.equal(
    capture.contains(watchPage.document.querySelector('#comments')),
    false,
    'the comment section is not captured',
  );
  assert.equal(
    capture.contains(watchPage.document.querySelector('#player')),
    false,
    'the player is not captured: the filter drops <video>, so it adds a blank box',
  );
  assert.ok(capture.querySelector('#top-level-buttons-computed'), 'the action row is kept');
  assert.ok(capture.querySelector('#description'), 'the description is kept');
});

test('watch: the capture node falls back to #primary without the metadata card', () => {
  withFixture('youtube/watch', ({ document }) => {
    document.querySelector('ytd-watch-metadata').remove();
    const post = youtube.findPosts(document)[0];
    const capture = youtube.getCaptureNode(post);
    assert.equal(capture, document.querySelector('#primary'));
    assert.equal(capture.contains(document.querySelector('#secondary')), false);
  });
});

test('watch: the capture node falls back to #player without #primary', () => {
  withFixture('youtube/watch', ({ document }) => {
    document.querySelector('#primary').remove();
    const post = youtube.findPosts(document)[0];
    const capture = youtube.getCaptureNode(post);
    assert.equal(capture, document.querySelector('#player'));
    assert.equal(capture.contains(document.querySelector('#secondary')), false);
  });
});

test('watch: mount point is the last button of the action button row', () => {
  const post = youtube.findPosts(watchPage.document)[0];
  const actions = watchPage.document.querySelector('#actions');
  const row = watchPage.document.querySelector('#top-level-buttons-computed');
  const lastButton = row.lastElementChild;
  const mount = youtube.getMountPoint(post);
  assert.equal(
    mount,
    lastButton,
    'the button goes beside the last button of the row so it joins that row',
  );
  assert.ok(actions.contains(mount), 'the mount point must live inside #actions');
  assert.equal(youtube.getTheme(post), 'light');
  const capture = youtube.getCaptureNode(post);
  assert.equal(capture, watchPage.document.querySelector('ytd-watch-metadata'));
  assert.ok(capture.contains(mount), 'the injected button lives inside the capture');
});

test('watch: mount point degrades to the menu renderer, then reports none', () => {
  withFixture('youtube/watch', ({ document }) => {
    const post = youtube.findPosts(document)[0];
    const renderer = document.querySelector('#actions ytd-menu-renderer');
    const rendererLast = renderer.lastElementChild;

    document.querySelector('#top-level-buttons-computed').remove();
    assert.equal(youtube.getMountPoint(post), rendererLast);

    // No `#actions`/`#top-row` fallback: a button mounted beside the action
    // bar sits outside the button row, half a row higher. Returning null
    // lets the lifecycle retry after the host renders the bar.
    renderer.remove();
    assert.equal(youtube.getMountPoint(post), null);
    assert.ok(document.querySelector('#actions'), 'the outer #actions wrapper is still present');
    assert.ok(document.querySelector('#top-row'), 'the #top-row shell is still present');
  });
});

test('feed: findPosts returns the two rich item cards', () => {
  withFixture('youtube/feed', ({ document }) => {
    const posts = youtube.findPosts(document);
    assert.equal(posts.length, 2);
    assert.deepEqual(posts, Array.from(document.querySelectorAll('ytd-rich-item-renderer')));
  });
});

test('feed: card fields come from the card markup', () => {
  withFixture('youtube/feed', ({ document }) => {
    const [first, second] = youtube.findPosts(document);

    assert.equal(youtube.getUrl(first), 'https://www.youtube.com/watch?v=aaaaaaaaaaa');
    assert.equal(youtube.getUrl(second), 'https://www.youtube.com/watch?v=bbbbbbbbbbb');
    assert.equal(youtube.getTitle(first), 'First Video Title');
    assert.equal(youtube.getAuthor(first).name, 'Creator One');
    assert.equal(youtube.getText(first), 'First Video Title');
    assert.deepEqual(youtube.getMedia(first), [
      {
        src: 'https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg',
        alt: 'First video thumbnail',
        type: 'image',
      },
    ]);
    assert.equal(youtube.getMountPoint(first), first.querySelector('#menu').parentElement);
  });
});

test('feed: the capture node is the card and #menu is hidden during capture', () => {
  withFixture('youtube/feed', ({ document }) => {
    for (const card of youtube.findPosts(document)) {
      const capture = youtube.getCaptureNode(card);
      assert.equal(capture, card);
      assert.equal(capture.querySelector('#menu'), card.querySelector('#menu'));
    }
    assert.deepEqual(youtube.hideDuringCapture, [
      '#menu',
      '.ytp-chrome-bottom',
      '#movie_player ytp-controls',
      '.ytd-thumbnail-overlay',
    ]);
  });
});
