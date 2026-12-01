import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is what registers it:
import '../src/sites/mastodon.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const { document, cleanup } = loadFixture('mastodon/post');
after(cleanup);

const mastodon = getSiteById('mastodon');

function statuses() {
  return mastodon.findPosts(document);
}

function topLevelPost() {
  return statuses()[0];
}

test('registers with no host list and a live generator check', () => {
  assert.ok(mastodon, 'importing src/sites/mastodon.js must register the adapter');
  assert.equal(mastodon.id, 'mastodon');
  assert.equal(mastodon.name, 'Mastodon');
  assert.deepEqual(mastodon.hosts, []);
  assert.equal(mastodon.containerSelector, '.column main, main, #mastodon');
  // `match` accepts the location for signature parity with the typedef.
  assert.equal(mastodon.match.length, 1);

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

test('findPosts returns every status once: a boost prepend is a sibling, not a wrapper', () => {
  const posts = statuses();
  assert.equal(posts.length, 2);

  // v4.2 renders a boost as a single status of the boosted post, preceded by
  // a sibling `.status__prepend`; nothing nests another `.status`.
  assert.equal(document.querySelectorAll('.status .status').length, 0);

  const prepend = document.querySelector('.status__prepend');
  assert.ok(prepend);
  assert.equal(prepend.closest('.status'), null);
  assert.ok(prepend.nextElementSibling.matches('.status'));

  assert.equal(posts[0], document.querySelector('.column main > .status'));
  assert.equal(posts[1], prepend.nextElementSibling);
});

test('getUrl resolves relative permalinks to absolute URLs', () => {
  const posts = statuses();
  assert.equal(mastodon.getUrl(posts[0]), 'https://mastodon.social/@ann/123');
  assert.equal(mastodon.getUrl(posts[1]), 'https://mastodon.social/@bob/456');
});

test('getText reads only the status content', () => {
  assert.equal(
    mastodon.getText(topLevelPost()),
    'The tide pools were full of small wonders this morning.',
  );
  assert.equal(
    mastodon.getText(statuses()[1]),
    'Morning fog over the harbour, again.',
  );
});

test('getAuthor separates the display name from the account handle', () => {
  const author = mastodon.getAuthor(topLevelPost());
  assert.deepEqual(author, {
    name: 'Ann Example',
    handle: '@ann@mastodon.social',
  });
  assert.ok(!author.name.includes('@'));
  assert.notEqual(author.handle, '');
});

test('getMedia returns absolute gallery images only', () => {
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
  // The thread line is inside `.status`; `.status__prepend` is outside the
  // capture. Only poll chrome is hidden, never the whole poll.
  assert.deepEqual(mastodon.hideDuringCapture, [
    '.status__line',
    '.poll__footer',
    '.poll__actions',
  ]);
  assert.ok(post.querySelector('.status__line'));
});

test('a detailed-status page is found, resolved and read as the focused post', () => {
  const detailed = loadFixture('mastodon/detailed');
  try {
    const posts = mastodon.findPosts(detailed.document);
    assert.equal(posts.length, 1);

    const [post] = posts;
    assert.ok(post.matches('.detailed-status'));

    const content = post.querySelector('.status__content p');
    assert.ok(content);
    assert.equal(mastodon.resolvePost(content), post);

    assert.equal(
      mastodon.getUrl(post),
      'https://mastodon.social/@ann/123',
    );
    assert.deepEqual(mastodon.getAuthor(post), {
      name: 'Ann Example',
      handle: '@ann@mastodon.social',
    });
    assert.equal(
      mastodon.getText(post),
      'The tide pools were full of small wonders this morning.',
    );
    assert.equal(
      mastodon.getMountPoint(post),
      post.querySelector('.detailed-status__action-bar'),
    );
  } finally {
    detailed.cleanup();
  }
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
