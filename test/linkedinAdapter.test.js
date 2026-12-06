import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is what registers it; production imports it from the
// composition root. Tests import it directly so they cover one adapter.
import '../src/sites/linkedin.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const linkedin = getSiteById('linkedin');

const feed = loadFixture('linkedin/feed');
after(feed.cleanup);

/** The first update in the feed fixture. */
function firstPost() {
  return linkedin.findPosts(feed.document)[0];
}

test('registers the linkedin adapter with its contract fields', () => {
  assert.ok(linkedin, 'importing src/sites/linkedin.js must register the adapter');
  assert.equal(linkedin.id, 'linkedin');
  assert.equal(linkedin.name, 'LinkedIn');
  assert.deepEqual(linkedin.hosts, ['linkedin.com']);
  assert.equal(linkedin.containerSelector, 'main, [role="main"]');
  assert.ok(Array.isArray(linkedin.hideDuringCapture));
  assert.ok(linkedin.hideDuringCapture.includes('.feed-shared-inline-show-more-text__button'));
});

test('resolves linkedin.com and its subdomains', () => {
  for (const hostname of ['linkedin.com', 'www.linkedin.com', 'ru.linkedin.com']) {
    const resolved = resolveSite({ hostname, href: `https://${hostname}/feed/` });
    assert.equal(resolved?.id, 'linkedin', hostname);
  }
  assert.equal(resolveSite({ hostname: 'example.com', href: 'https://example.com/' }), null);
});

test('findPosts returns both feed updates in order', () => {
  const posts = linkedin.findPosts(feed.document);
  assert.equal(posts.length, 2);
  assert.equal(
    posts[0],
    feed.document.querySelector('[data-urn="urn:li:activity:7000000000000000001"]'),
  );
  assert.equal(
    posts[1],
    feed.document.querySelector('[data-urn="urn:li:activity:7000000000000000002"]'),
  );
});

test('getUrl builds the permalink from the activity urn', () => {
  assert.equal(
    linkedin.getUrl(firstPost()),
    'https://www.linkedin.com/feed/update/urn:li:activity:7000000000000000001/',
  );
});

test('getText reads the update text component', () => {
  assert.equal(linkedin.getText(firstPost()), 'A short post body.');
  assert.equal(linkedin.getText(linkedin.findPosts(feed.document)[1]), 'A second post without media.');
});

test('getAuthor reads the actor name', () => {
  assert.deepEqual(linkedin.getAuthor(firstPost()), { name: 'Ann Dev', handle: '' });
});

test('getMedia returns the absolute image URL', () => {
  assert.deepEqual(linkedin.getMedia(firstPost()), [
    { src: 'https://media.example/img.jpg', alt: 'Post image', type: 'image' },
  ]);
});

test('getMedia is empty for an update without media', () => {
  assert.deepEqual(linkedin.getMedia(linkedin.findPosts(feed.document)[1]), []);
});

test('getMountPoint is the social actions bar inside the update', () => {
  const post = firstPost();
  const actions = post.querySelector('.social-details-social-actions');
  assert.equal(linkedin.getMountPoint(post), actions);
  assert.ok(post.contains(linkedin.getMountPoint(post)));
});

test('getCaptureNode is the update root and getTheme follows pageTheme', () => {
  const post = firstPost();
  assert.equal(linkedin.getCaptureNode(post), post);
  assert.equal(linkedin.getTheme(post), 'light');
});

test('the permalink fixture exposes the see-more button and text', () => {
  const post = loadFixture('linkedin/post');
  try {
    const posts = linkedin.findPosts(post.document);
    assert.equal(posts.length, 2);
    assert.ok(posts[0].querySelector('.feed-shared-inline-show-more-text__button'));
    assert.ok(posts[1].querySelector('.feed-shared-inline-show-more-text__button'));

    // The text component is preferred over its description wrapper, so the
    // wrapper's button label never leaks into the shared text.
    const withTextComponent = linkedin.getText(posts[0]);
    assert.equal(withTextComponent, 'A permalink post body that keeps going for a while.');
    assert.ok(withTextComponent.includes('A permalink post body'));
    assert.ok(!withTextComponent.includes('see more'));

    // Older markup exposes only the wrapper: the button inside it is stripped.
    const descriptionOnly = linkedin.getText(posts[1]);
    assert.equal(descriptionOnly, 'A description-only body without a text component.');
    assert.ok(descriptionOnly.includes('A description-only body'));
    assert.ok(!descriptionOnly.includes('see more'));

    assert.deepEqual(linkedin.getMedia(posts[0]), [
      { src: 'https://media.example/permalink.jpg', alt: 'Permalink image', type: 'image' },
    ]);
    assert.equal(
      linkedin.getUrl(posts[0]),
      'https://www.linkedin.com/feed/update/urn:li:activity:7000000000000000001/',
    );
  } finally {
    post.cleanup();
  }
});

test('live feed: listitem cards with expandable text and a localized share control', () => {
  const { document, cleanup, window } = loadFixture('linkedin/live-feed');
  try {
    const posts = linkedin.findPosts(document);
    assert.equal(posts.length, 1, 'suggested cards and the composer are not posts');

    const post = posts[0];
    assert.equal(post.getAttribute('role'), 'listitem');
    assert.equal(linkedin.getText(post), 'A live post body.');
    assert.deepEqual(linkedin.getAuthor(post), { name: 'Acme', handle: '' });
    assert.deepEqual(linkedin.getMedia(post), [
      { src: 'https://media.licdn.com/dms/image/v2/post.jpg', alt: 'Post image', type: 'image' },
    ]);
    assert.equal(
      linkedin.getUrl(post),
      window.location.href,
      'without an activity urn the page URL is the best available link',
    );
    assert.equal(
      linkedin.getMountPoint(post),
      post.querySelector('button[aria-label="Поделиться"]'),
      'our button mounts beside the native share control',
    );
    assert.equal(linkedin.resolvePost(post.querySelector('[data-testid="expandable-text-box"]')), post);
  } finally {
    cleanup();
  }
});

test('every method is total on missing input', () => {
  assert.deepEqual(linkedin.findPosts(null), []);
  assert.equal(linkedin.resolvePost(null), null);
  assert.equal(linkedin.getUrl(null), '');
  assert.equal(linkedin.getTitle(null), '');
  assert.deepEqual(linkedin.getAuthor(null), { name: '', handle: '' });
  assert.equal(linkedin.getText(null), '');
  assert.deepEqual(linkedin.getMedia(null), []);
  assert.equal(linkedin.getMountPoint(null), null);
  assert.equal(linkedin.getCaptureNode(null), null);
  assert.equal(linkedin.getTheme(null), 'light');
});
