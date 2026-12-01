/**
 * Bluesky (`bsky.app`) site adapter.
 *
 * Bluesky's web client is a React app without a stable semantic markup, but it
 * exposes `data-testid` hooks: posts are `[data-testid="feedItem"]`, the body
 * text is `[data-testid="postText"]` and the actions bar is
 * `[data-testid="postActionRow"]`. Permalinks are ordinary profile links whose
 * path contains `/post/`.
 *
 * Every method is total: a hostile page, a detached node or a missing DOM
 * yields the documented safe default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  shadowClosest,
  shadowQueryAll,
  textOf,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

/** The public Bluesky web origin, used to resolve relative post links. */
const BASE_URL = 'https://bsky.app';

/** A timeline/permalink post. */
const FEED_ITEM_SELECTOR = '[data-testid="feedItem"]';
/** Both observed spellings of a post container. */
const POST_SELECTOR = '[data-testid="feedItem"], article[data-testid^="feedItem"]';
/** The post body. */
const TEXT_SELECTOR = '[data-testid="postText"]';
/** The actions row a share button may be mounted into. */
const ACTION_ROW_SELECTOR = '[data-testid="postActionRow"], [role="group"]';
/** Avatars appear in feeds and must never be shared as post media. */
const AVATAR_SELECTOR = '[data-testid="userAvatarImage"]';
/** Post images: the embed wrapper first, then any CDN-hosted image. */
const MEDIA_SELECTOR = '[data-testid="contentHider-post"] img, img[src*="cdn"]';
/** Links whose path is exactly `/profile/<handle>`. */
const PROFILE_LINK_SELECTOR = 'a[href^="/profile/"]';
/** Links to a concrete post. */
const POST_LINK_SELECTOR = 'a[href*="/post/"]';

/**
 * `node`'s first match for `selector`, or null when the query throws.
 *
 * @param {Element|null|undefined} node
 * @param {string} selector
 * @returns {Element|null}
 */
function safeQuery(node, selector) {
  try {
    return node && typeof node.querySelector === 'function'
      ? node.querySelector(selector)
      : null;
  } catch {
    return null;
  }
}

/**
 * `node`'s matches for `selector` as an array, or [] when the query throws.
 *
 * @param {Element|null|undefined} node
 * @param {string} selector
 * @returns {Element[]}
 */
function safeQueryAll(node, selector) {
  try {
    return node && typeof node.querySelectorAll === 'function'
      ? Array.from(node.querySelectorAll(selector))
      : [];
  } catch {
    return [];
  }
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost feed items in discovery order
 */
function findPosts(root) {
  const candidates = shadowQueryAll(root, POST_SELECTOR);
  // A quoted post nests a feed item inside another: keep only the outermost.
  return candidates.filter((post) => !candidates.some(
    (other) => other !== post && other.contains(post),
  ));
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, FEED_ITEM_SELECTOR);
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  try {
    for (const link of safeQueryAll(post, POST_LINK_SELECTOR)) {
      const url = toAbsoluteUrl(link.getAttribute('href'), BASE_URL);
      if (url !== '') return url;
    }
  } catch {
    /* fall through to the empty URL */
  }
  return '';
}

/**
 * @returns {string} Bluesky has no per-post title.
 */
function getTitle() {
  return '';
}

/**
 * The handle link is the profile link whose path is exactly `/profile/<handle>`
 * (the permalink is `/profile/<handle>/post/<rkey>`). `name` keeps the bare
 * handle and `handle` carries the conventional leading `@`.
 *
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  let name = '';
  try {
    for (const link of safeQueryAll(post, PROFILE_LINK_SELECTOR)) {
      const href = link.getAttribute('href') ?? '';
      const match = href.match(/^\/profile\/([^/?#]+)\/?$/);
      if (match) {
        name = safeDecode(match[1]);
        break;
      }
    }
  } catch {
    /* treat a broken author node as absent */
  }

  if (name === '') return { name: '', handle: '' };
  return { name, handle: name.startsWith('@') ? name : `@${name}` };
}

/**
 * Percent-decode a path segment, falling back to the raw value.
 *
 * @param {string} value
 * @returns {string}
 */
function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  return textOf(safeQuery(post, TEXT_SELECTOR));
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  const seen = new Set();
  for (const image of safeQueryAll(post, MEDIA_SELECTOR)) {
    try {
      if (image.matches(AVATAR_SELECTOR) || image.closest(AVATAR_SELECTOR)) continue;
    } catch {
      continue;
    }

    const src = toAbsoluteUrl(image.getAttribute('src'), BASE_URL);
    if (src === '' || seen.has(src)) continue;

    seen.add(src);
    media.push({ src, alt: image.getAttribute('alt') ?? '', type: 'image' });
  }
  return media;
}

/**
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  return safeQuery(post, ACTION_ROW_SELECTOR);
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
export const bluesky = {
  id: 'bluesky',
  name: 'Bluesky',
  hosts: ['bsky.app'],
  containerSelector: 'main, [role="main"]',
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
    '[data-testid="feedItemPinnedMarker"]',
    '[data-testid="postLabels"]',
  ],
};

registerSite(bluesky);

export default bluesky;
