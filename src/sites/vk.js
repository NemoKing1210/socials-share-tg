/**
 * VK (vk.com) site adapter.
 *
 * VK serves two different DOMs: the desktop wall/feed renders posts as
 * `.wall_item[data-post-id]`, while the mobile site renders `[data-post-id]`
 * items inside `.feed_wall`. Both identify a post by `owner_id` in
 * `data-post-id`, so the permalink is always `https://vk.com/wall<owner_id>`.
 * `vk.com` redirects to `vk.ru` in Russia, so both hosts must resolve.
 *
 * Every method is total: a hostile page, a detached node or a missing DOM
 * yields the documented safe default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  lightQueryAll as shadowQueryAll,
  textOf,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

/** Desktop wall items and mobile data-post-id items. */
const POST_SELECTOR = '.wall_item, [data-post-id]';
/** Post body text: desktop first, mobile second. */
const TEXT_SELECTOR = '.wall_post_text, .wall_text';
/** Post title, in front of the author fallback. */
const TITLE_SELECTOR = '.wall_post_title, .post_title';
/** Ordered author-name sources. */
const AUTHOR_SELECTORS = [
  'a.author',
  '.post_author a',
  '.author a',
  '.wall_post_author_name',
];
/** Ordered image containers used by wall and feed posts. */
const MEDIA_SELECTOR = '.page_post_sized_thumbs img, .wall_photo_thumb img, .post_media img';
/** Ordered action bars a share button can be mounted in. */
const MOUNT_SELECTORS = ['.like_btns', '.post_actions', '.like_wr'];
/** Markers the collapsed post text carries before expansion. */
const SHOW_MORE = /Показать полностью|Show more/g;
/** `data-post-id` is `<owner_id>_<post_id>`, with a leading `-` for groups. */
const POST_ID = /^(-?\d+)_(\d+)$/;

/**
 * `post.querySelector` that never throws.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element|null}
 */
function safeQuery(post, selector) {
  try {
    if (!post || typeof post.querySelector !== 'function') return null;
    return post.querySelector(selector);
  } catch {
    return null;
  }
}

/**
 * Posts in `root`, keeping only the outermost match so a nested duplicate is
 * returned once.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]}
 */
function findPosts(root) {
  if (!root) return [];

  let matches = [];
  try {
    matches = shadowQueryAll(root, POST_SELECTOR).filter((element) => (
      element.classList?.contains('wall_item') === true
      || element.hasAttribute?.('data-post-id') === true
    ));
  } catch {
    return [];
  }

  return matches.filter((element) => !matches.some(
    (other) => other !== element && other.contains(element),
  ));
}

/**
 * @param {Element|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  try {
    return node?.closest?.(POST_SELECTOR) ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  try {
    if (!post || typeof post.getAttribute !== 'function') return '';

    const rawId = (post.getAttribute('data-post-id') ?? '').trim();
    const match = POST_ID.exec(rawId);
    if (match) {
      const url = toAbsoluteUrl(`https://vk.com/wall${match[1]}_${match[2]}`);
      if (url !== '') return url;
    }

    const link = safeQuery(post, 'a[href*="/wall"]');
    if (link) {
      const url = toAbsoluteUrl(link.getAttribute('href'));
      if (url !== '') return url;
    }
  } catch {
    /* fall through to the empty URL */
  }
  return '';
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  try {
    const title = textOf(safeQuery(post, TITLE_SELECTOR));
    if (title !== '') return title;
  } catch {
    /* fall through to the author name */
  }
  return getAuthor(post).name;
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  for (const selector of AUTHOR_SELECTORS) {
    const node = safeQuery(post, selector);
    const name = textOf(node);
    if (name !== '') return { name, handle: '' };
  }
  return { name: '', handle: '' };
}

/**
 * Post body text with the collapsed-view "show more" marker removed.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  const node = safeQuery(post, TEXT_SELECTOR);
  if (!node) return '';
  return textOf(node)
    .replace(SHOW_MORE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return media;

    const seen = new Set();
    for (const image of post.querySelectorAll(MEDIA_SELECTOR)) {
      const raw = image.getAttribute('src') || image.getAttribute('data-src') || '';
      const src = toAbsoluteUrl(raw);
      if (src === '' || seen.has(src)) continue;
      seen.add(src);
      media.push({ src, alt: image.alt || '', type: 'image' });
    }
  } catch {
    /* keep whatever was collected before the hostile node */
  }
  return media;
}

/**
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  for (const selector of MOUNT_SELECTORS) {
    const node = safeQuery(post, selector);
    if (node) return node;
  }
  return null;
}

/**
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getCaptureNode(post) {
  return post ?? null;
}

/**
 * @returns {'light'|'dark'}
 */
function getTheme() {
  return pageTheme();
}

/** @type {import('./index.js').SiteAdapter} */
export const vk = {
  id: 'vk',
  name: 'VK',
  hosts: ['vk.com', 'vk.ru'],
  containerSelector: '#feed_wall, .feed_wall, main',
  findPosts,
  resolvePost,
  getMountPoint,
  getUrl,
  getTitle,
  getAuthor,
  getText,
  getMedia,
  getCaptureNode,
  getTheme,
  hideDuringCapture: [
    '.replies',
    '.wall_reply_preview',
    '.post_ad_mark',
    '.wall_post_text_more',
  ],
};

registerSite(vk);

export default vk;
