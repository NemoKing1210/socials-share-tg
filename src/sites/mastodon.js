/**
 * Mastodon site adapter.
 *
 * Mastodon is federated: there is no hostname list. A page is recognised by its
 * `<meta name="generator" content="Mastodon …">` declaration instead, read from
 * the live document at match time. Posts are `.status` elements; a boost nests
 * another `.status` inside the boosted one, so the nested element is treated as
 * part of its outer post rather than as a separate post.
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

/** A post, including the nested `.status` of a boost. */
const STATUS_SELECTOR = '.status';
/** The post body. */
const CONTENT_SELECTOR = '.status__content';
/** The permalink anchor lives inside the relative-time wrapper. */
const PERMALINK_SELECTOR = '.status__relative-time a';
/** The actions row a share button may be mounted into. */
const ACTION_BAR_SELECTOR = '.status__action-bar';
/** Author display name and account handle. */
const DISPLAY_NAME_SELECTOR = '.display-name';
const ACCOUNT_NAME_SELECTOR = '.account__display-name';
/** Post attachments. */
const MEDIA_SELECTOR = '.media-gallery img, .status__attachments img';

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
 * Whether `node` lives in `post`'s own subtree rather than in a nested boost.
 *
 * @param {Node} node
 * @param {Element|null|undefined} post
 * @returns {boolean}
 */
function isOwn(node, post) {
  return shadowClosest(node, STATUS_SELECTOR) === post;
}

/**
 * First match for `selector` belonging to `post` itself.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element|null}
 */
function ownQuery(post, selector) {
  return safeQueryAll(post, selector).find((node) => isOwn(node, post)) ?? null;
}

/**
 * `post`'s own matches for `selector`, excluding nested boosts.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element[]}
 */
function ownQueryAll(post, selector) {
  return safeQueryAll(post, selector).filter((node) => isOwn(node, post));
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost statuses in discovery order
 */
function findPosts(root) {
  const candidates = shadowQueryAll(root, STATUS_SELECTOR);
  // A boost nests another status: keep only the outermost post.
  return candidates.filter((status) => !candidates.some(
    (other) => other !== status && other.contains(status),
  ));
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, STATUS_SELECTOR);
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  const link = ownQuery(post, PERMALINK_SELECTOR);
  return link ? toAbsoluteUrl(link.getAttribute('href')) : '';
}

/**
 * @returns {string} Mastodon has no per-post title.
 */
function getTitle() {
  return '';
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  const name = textOf(ownQuery(post, DISPLAY_NAME_SELECTOR));
  let handle = textOf(ownQuery(post, ACCOUNT_NAME_SELECTOR));

  // The account element may also wrap the display name; keep only the
  // `@user@host` token.
  const token = handle.match(/@[^\s@]+@[^\s@]+/);
  if (token) {
    handle = token[0];
  } else if (handle !== '' && !handle.startsWith('@')) {
    handle = `@${handle}`;
  }

  return { name, handle };
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  const contents = ownQueryAll(post, CONTENT_SELECTOR)
    .map((content) => textOf(content))
    .filter((text) => text !== '');
  return contents.join(' ');
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  const seen = new Set();
  for (const image of ownQueryAll(post, MEDIA_SELECTOR)) {
    const src = toAbsoluteUrl(image.getAttribute('src'));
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
  return ownQuery(post, ACTION_BAR_SELECTOR);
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

/**
 * Whether this page is rendered by Mastodon, read from the generator meta.
 *
 * The document is inspected at call time, and a missing DOM (an early import or
 * a sandboxed context) is simply "not Mastodon".
 *
 * @returns {boolean}
 */
export function match() {
  try {
    if (typeof document === 'undefined' || !document) return false;
    const meta = document.querySelector('meta[name="generator"]');
    if (!meta) return false;
    const content = meta.getAttribute('content') ?? meta.content ?? '';
    return typeof content === 'string' && content.toLowerCase().includes('mastodon');
  } catch {
    return false;
  }
}

/** @type {import('./index.js').SiteAdapter} */
export const mastodon = {
  id: 'mastodon',
  name: 'Mastodon',
  hosts: [],
  match,
  containerSelector: '.column main, main, #mastodon',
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
    '.status__prepend',
    '.status__relative-time + [class*="thread"]',
    '[class*="poll"]',
  ],
};

registerSite(mastodon);

export default mastodon;
