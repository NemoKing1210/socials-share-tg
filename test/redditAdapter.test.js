import test from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter module registers it under the `reddit` id, so this
// import must happen before any `resolveSite` call.
import reddit from '../src/sites/reddit.js';
import { resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

/**
 * Load a fixture for one test and clean up its globals afterwards.
 *
 * @param {import('node:test').TestContext} t
 * @param {string} name path under `test/fixtures/`
 */
function useFixture(t, name) {
  const fixture = loadFixture(name);
  t.after(fixture.cleanup);
  return fixture;
}

/**
 * Load the feed fixture and recreate the open shadow root Reddit's custom
 * elements render around the action bar.
 *
 * jsdom does not execute the site's custom-element definitions, so the shadow
 * root does not exist on its own. The shadow markup below mirrors live Reddit
 * markup; the fixture itself holds only light-DOM slots and hosts. Verify this
 * against live markup when the adapters are checked in a browser.
 *
 * @param {import('node:test').TestContext} t
 */
function loadFeed(t) {
  const fixture = useFixture(t, 'reddit/feed');
  const post = fixture.document.querySelector('shreddit-post');
  post.attachShadow({ mode: 'open' }).innerHTML =
    '<div slot="post-actions"><share-button></share-button></div>';
  return { ...fixture, post };
}

test('resolves Reddit hosts including old and sh subdomains', () => {
  for (const hostname of ['reddit.com', 'www.reddit.com', 'old.reddit.com', 'sh.reddit.com']) {
    const site = resolveSite({ hostname, href: `https://${hostname}/` });
    assert.ok(site, `${hostname} must resolve`);
    assert.equal(site.id, 'reddit');
    assert.equal(site.name, 'Reddit');
  }

  assert.equal(reddit.shadow, true);
  assert.equal(reddit.containerSelector, 'shreddit-feed, #siteTable, main');
});

test('findPosts returns each shreddit-post host inside shreddit-feed', (t) => {
  const { document } = loadFeed(t);

  const posts = reddit.findPosts(document);

  assert.equal(posts.length, 2);
  for (const post of posts) {
    assert.equal(post.tagName, 'SHREDDIT-POST');
    assert.equal(post.parentElement.tagName, 'SHREDDIT-FEED');
  }
});

test('new UI reads the permalink, author, title, selftext and media', (t) => {
  const { post } = loadFeed(t);

  assert.equal(
    reddit.getUrl(post),
    'https://www.reddit.com/r/example/comments/abc123/a_post/',
  );
  assert.deepEqual(reddit.getAuthor(post), { name: 'ann_dev', handle: 'u/ann_dev' });
  assert.equal(reddit.getTitle(post), 'A post title');
  assert.equal(reddit.getText(post), 'Hello world. Second paragraph.');
  assert.deepEqual(reddit.getMedia(post), [
    { src: 'https://i.redd.it/abc.jpg', alt: '', type: 'image' },
  ]);
});

test('new UI mounts into the post action bar and captures the post host', (t) => {
  const { post } = loadFeed(t);

  const mount = reddit.getMountPoint(post);
  assert.ok(mount, 'the post must expose a mount point');
  assert.equal(post.contains(mount), true);
  assert.ok(
    mount.matches('shreddit-post-share-button, share-button, [slot="post-actions"]'),
    `unexpected mount point: ${mount.tagName}`,
  );

  assert.equal(reddit.getCaptureNode(post), post);
  assert.equal(reddit.getTheme(post), 'light');
});

test('old UI reads the .thing post and mounts on .flat-list.buttons', (t) => {
  const { document } = useFixture(t, 'reddit/old');

  const posts = reddit.findPosts(document);
  assert.equal(posts.length, 1);
  const post = posts[0];
  assert.equal(post, document.querySelector('#siteTable .thing'));
  assert.equal(post.tagName, 'DIV');

  assert.equal(
    reddit.getUrl(post),
    'https://old.reddit.com/r/example/comments/old123/old_post/',
  );
  assert.equal(reddit.getTitle(post), 'Old post title');
  assert.deepEqual(reddit.getAuthor(post), { name: 'old_user', handle: 'u/old_user' });
  assert.equal(reddit.getText(post), 'Old post body with spaced text.');
  assert.deepEqual(reddit.getMedia(post), [
    { src: 'https://i.redd.it/old.jpg', alt: '', type: 'image' },
    { src: 'https://i.redd.it/old-expando.jpg', alt: 'Expando image', type: 'image' },
  ]);
  assert.equal(reddit.getMountPoint(post), post.querySelector('.flat-list.buttons'));
  assert.equal(reddit.getCaptureNode(post), post);
});

test('resolvePost climbs from a comment to its owning post', (t) => {
  const { document } = useFixture(t, 'reddit/permalink');
  const post = document.querySelector('shreddit-post');
  const comment = document.getElementById('comment-1');

  assert.equal(reddit.resolvePost(comment), post);
  assert.equal(reddit.resolvePost(post), post);
  assert.equal(reddit.resolvePost(document.getElementById('comment-orphan')), null);
});

test('hideDuringCapture hides promoted and skeleton chrome', () => {
  assert.ok(reddit.hideDuringCapture.includes('.promoted'));
  assert.ok(reddit.hideDuringCapture.includes('[data-testid="promoted-label"]'));
  assert.ok(reddit.hideDuringCapture.includes('.comment-skeleton'));
});

test('the adapter is total for missing nodes and roots', () => {
  assert.deepEqual(reddit.findPosts(null), []);
  assert.equal(reddit.resolvePost(null), null);
  assert.equal(reddit.getUrl(null), '');
  assert.equal(reddit.getTitle(null), '');
  assert.deepEqual(reddit.getAuthor(null), { name: '', handle: '' });
  assert.equal(reddit.getText(null), '');
  assert.deepEqual(reddit.getMedia(null), []);
  assert.equal(reddit.getMountPoint(null), null);
  assert.equal(reddit.getCaptureNode(null), null);
  assert.equal(reddit.getTheme(null), 'light');
});
