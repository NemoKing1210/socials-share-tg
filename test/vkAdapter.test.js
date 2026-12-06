import test, { after } from 'node:test';
import assert from 'node:assert/strict';

// Importing the adapter is what registers it with the site registry.
import '../src/sites/vk.js';
import { getSiteById, resolveSite } from '../src/sites/index.js';
import { loadFixture } from './helpers/fixtures.js';

const wallPage = loadFixture('vk/wall');
const feedPage = loadFixture('vk/feed');
const mobilePage = loadFixture('vk/mobile');

after(() => {
  mobilePage.cleanup();
  feedPage.cleanup();
  wallPage.cleanup();
});

const vk = getSiteById('vk');

test('registers a vk adapter that resolves vk.com, vk.ru and their subdomains', () => {
  assert.ok(vk, 'importing src/sites/vk.js must register the adapter');
  assert.equal(vk.id, 'vk');
  assert.equal(vk.name, 'VK');
  assert.deepEqual(vk.hosts, ['vk.com', 'vk.ru']);
  assert.equal(vk.containerSelector, '#feed_wall, .feed_wall, main');

  for (const hostname of ['vk.com', 'm.vk.com', 'www.vk.com', 'vk.ru', 'm.vk.ru']) {
    const loc = { hostname, href: `https://${hostname}/feed` };
    assert.equal(resolveSite(loc)?.id, 'vk', `https://${hostname}/ must resolve to vk`);
  }
});

test('wall: findPosts returns the wall item', () => {
  const posts = vk.findPosts(wallPage.document);
  assert.equal(posts.length, 1);
  assert.equal(posts[0], wallPage.document.querySelector('.wall_item'));
});

test('wall: resolvePost walks up from an inner node to the wall item', () => {
  const post = wallPage.document.querySelector('.wall_item');
  const inner = wallPage.document.querySelector('.wall_post_text');
  assert.equal(vk.resolvePost(inner), post);
});

test('wall: getUrl is derived from data-post-id', () => {
  const post = wallPage.document.querySelector('.wall_item');
  assert.equal(vk.getUrl(post), 'https://vk.com/wall-12345_6789');
});

test('wall: getAuthor reads the author link', () => {
  const post = wallPage.document.querySelector('.wall_item');
  assert.deepEqual(vk.getAuthor(post), { name: 'Иван Петров', handle: '' });
});

test('wall: getText keeps the post body and drops the "show more" marker', () => {
  const post = wallPage.document.querySelector('.wall_item');
  const text = vk.getText(post);
  assert.equal(text, 'Первая строка поста. Вторая строка поста.');
  assert.ok(text.includes('Первая строка поста.'));
  assert.ok(text.includes('Вторая строка поста.'));
  assert.ok(!text.includes('Показать полностью'));
});

test('wall: getMedia returns one absolute image', () => {
  const post = wallPage.document.querySelector('.wall_item');
  assert.deepEqual(vk.getMedia(post), [
    {
      src: 'https://sun9-1.userapi.com/impg/photo1.jpg',
      alt: 'Фото один',
      type: 'image',
    },
  ]);
});

test('wall: getMountPoint is inside the like buttons bar', () => {
  const post = wallPage.document.querySelector('.wall_item');
  const likeBar = post.querySelector('.like_btns');
  const mount = vk.getMountPoint(post);
  assert.ok(mount);
  assert.ok(likeBar.contains(mount));
});

test('wall: getCaptureNode is the wall item and getTitle falls back to the author', () => {
  const post = wallPage.document.querySelector('.wall_item');
  assert.equal(vk.getCaptureNode(post), post);
  assert.equal(vk.getTitle(post), 'Иван Петров');
  assert.equal(vk.getTheme(post), 'light');
});

test('hideDuringCapture removes comment previews and ad labels', () => {
  for (const selector of ['.replies', '.wall_reply_preview', '.post_ad_mark', '.wall_post_text_more']) {
    assert.ok(vk.hideDuringCapture.includes(selector), `missing ${selector}`);
  }
});

test('feed: findPosts returns both deduplicated posts', () => {
  const posts = vk.findPosts(feedPage.document);
  assert.equal(posts.length, 2);
  assert.equal(new Set(posts).size, 2);
  assert.deepEqual(
    posts.map((post) => post.getAttribute('data-post-id')),
    ['-111_101', '-222_202'],
  );
  for (const post of posts) {
    assert.ok(post.querySelector('.like_btns'), 'mount point present in feed post');
  }
});

test('mobile: findPosts returns the data-post-id item in the feed wall', () => {
  const posts = vk.findPosts(mobilePage.document);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].getAttribute('data-post-id'), '-111_222');
  assert.ok(posts[0].closest('.feed_wall'));
});

test('mobile: getUrl is built from data-post-id', () => {
  const post = vk.findPosts(mobilePage.document)[0];
  assert.equal(vk.getUrl(post), 'https://vk.com/wall-111_222');
});

test('mobile: getText reads .wall_text without the marker and mount is in .like_wr', () => {
  const post = vk.findPosts(mobilePage.document)[0];
  const text = vk.getText(post);
  assert.equal(text, 'Мобильный пост.');
  assert.ok(!text.includes('Показать полностью'));

  const mount = vk.getMountPoint(post);
  assert.ok(mount);
  assert.ok(post.querySelector('.like_wr').contains(mount));
});

test('methods are total on a missing node', () => {
  assert.deepEqual(vk.findPosts(null), []);
  assert.equal(vk.resolvePost(null), null);
  assert.equal(vk.getUrl(null), '');
  assert.equal(vk.getTitle(null), '');
  assert.deepEqual(vk.getAuthor(null), { name: '', handle: '' });
  assert.equal(vk.getText(null), '');
  assert.deepEqual(vk.getMedia(null), []);
  assert.equal(vk.getMountPoint(null), null);
  assert.equal(vk.getCaptureNode(null), null);
});
