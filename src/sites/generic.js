/**
 * Generic (opt-in) site adapter.
 *
 * Fallback for pages no named adapter matches. It is heuristic: the largest
 * `article` (or `[role="article"]`) with a meaningful amount of text is
 * treated as the post, links are resolved against the page URL and images are
 * filtered by rendered size. The adapter is only resolved when
 * `sites.generic` is enabled (see `sites/index.js`).
 *
 * Every method is total: a hostile page, a detached node or a missing DOM
 * yields the documented safe default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  shadowClosest,
  textOf,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

/** Posts need at least this many collapsed characters to count. */
const MIN_POST_TEXT = 200;
/** At most this many posts are returned per container. */
const MAX_POSTS = 5;
/** At most this many images are returned per post. */
const MAX_MEDIA = 8;
/** Images must render at least this large in both dimensions. */
const MIN_MEDIA_SIZE = 120;

/** Elements that look like a post. */
const POST_SELECTOR = 'article, [role="article"]';
/** Ordered permalink sources inside a post. */
const PERMALINK_SELECTORS = ['a[rel="bookmark"][href]', 'link[rel="canonical"][href]'];
/** Where a share button may be mounted inside a post. */
const MOUNT_SELECTOR = '[class*="share"], [class*="action"], [role="group"]';
/** Fallback mount points when no actions bar is recognised. */
const MOUNT_FALLBACK_SELECTOR = 'footer, [data-sst-footer]';

/** The current page href, or undefined outside a DOM. */
function currentHref() {
  try {
    if (typeof location !== 'undefined' && location && typeof location.href === 'string') {
      return location.href || undefined;
    }
  } catch {
    /* location can be unavailable in a sandboxed context */
  }
  return undefined;
}

/** The current document, or null outside a DOM. */
function currentDocument() {
  try {
    return typeof document !== 'undefined' ? document : null;
  } catch {
    return null;
  }
}

/**
 * `node`'s querySelector result, or null when the query throws.
 *
 * @param {Element} node
 * @param {string} selector
 * @returns {Element|null}
 */
function safeQuery(node, selector) {
  try {
    return node.querySelector(selector);
  } catch {
    return null;
  }
}

/**
 * `root`'s querySelectorAll result as an array, or [] when the query throws.
 *
 * @param {Document|Element} root
 * @param {string} selector
 * @returns {Element[]}
 */
function safeQueryAll(root, selector) {
  try {
    return Array.from(root.querySelectorAll(selector));
  } catch {
    return [];
  }
}

/**
 * Whether `absolute` is a same-origin URL whose path is deeper than `/`.
 *
 * @param {string} absolute
 * @param {string|undefined} base
 * @returns {boolean}
 */
function looksLikePermalink(absolute, base) {
  if (absolute === '') return false;
  try {
    const url = new URL(absolute);
    if (url.pathname.length <= 1) return false;
    if (typeof base !== 'string' || base === '') return true;
    return url.origin === new URL(base).origin;
  } catch {
    return false;
  }
}

/**
 * First permalink URL inside `post`, preferring explicit rel values over any
 * same-origin link with a real path.
 *
 * @param {Element} post
 * @param {string|undefined} base
 * @returns {string}
 */
function findPermalink(post, base) {
  for (const selector of PERMALINK_SELECTORS) {
    const node = safeQuery(post, selector);
    if (!node) continue;
    const absolute = toAbsoluteUrl(node.getAttribute('href'), base);
    if (absolute !== '') return absolute;
  }

  for (const link of safeQueryAll(post, 'a[href]')) {
    const absolute = toAbsoluteUrl(link.getAttribute('href'), base);
    if (looksLikePermalink(absolute, base)) return absolute;
  }
  return '';
}

/**
 * Rendered (or declared) size of an image on either axis. jsdom has no layout
 * engine, so both `naturalWidth` and `width` are 0 there; the width/height
 * content attributes are the last fallback.
 *
 * @param {HTMLImageElement} image
 * @param {'naturalWidth'|'naturalHeight'} naturalName
 * @param {'width'|'height'} renderedName
 * @returns {number} a positive size, or 0 when unknown
 */
function measureImage(image, naturalName, renderedName) {
  const natural = image[naturalName];
  if (typeof natural === 'number' && Number.isFinite(natural) && natural > 0) return natural;

  const rendered = image[renderedName];
  if (typeof rendered === 'number' && Number.isFinite(rendered) && rendered > 0) {
    return rendered;
  }

  const declared = Number.parseInt(image.getAttribute(renderedName) ?? '', 10);
  return Number.isFinite(declared) && declared > 0 ? declared : 0;
}

/**
 * @param {Document|Element} root
 * @returns {Element[]} up to {@link MAX_POSTS} posts, longest text first
 */
function findPosts(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return [];

  const candidates = [];
  for (const element of safeQueryAll(root, POST_SELECTOR)) {
    let length = 0;
    try {
      length = textOf(element).length;
    } catch {
      length = 0;
    }
    if (length >= MIN_POST_TEXT) candidates.push({ element, length });
  }

  // A nested article is part of its ancestor's text: keep only the outermost.
  const outermost = candidates.filter((candidate) => !candidates.some(
    (other) => other !== candidate && other.element.contains(candidate.element),
  ));

  outermost.sort((a, b) => b.length - a.length);
  return outermost.slice(0, MAX_POSTS).map((candidate) => candidate.element);
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  const base = currentHref();
  try {
    if (!post || typeof post.querySelector !== 'function') return base ?? '';

    const permalink = findPermalink(post, base);
    if (permalink !== '') return permalink;

    const firstLink = safeQuery(post, 'a[href]');
    if (firstLink) {
      const absolute = toAbsoluteUrl(firstLink.getAttribute('href'), base);
      if (absolute !== '') return absolute;
    }
  } catch {
    /* fall through to the page URL */
  }
  return base ?? '';
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  try {
    if (post && typeof post.querySelector === 'function') {
      const heading = safeQuery(post, 'h1, h2, [role="heading"]');
      const text = textOf(heading);
      if (text !== '') return text;
    }
  } catch {
    /* fall through to the document title */
  }

  try {
    const title = currentDocument()?.title;
    return typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : '';
  } catch {
    return '';
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  try {
    if (post && typeof post.querySelector === 'function') {
      const node = safeQuery(post, '[rel="author"]')
        ?? safeQuery(post, '[class*="author"] a')
        ?? safeQuery(post, '[class*="byline"]');
      return { name: textOf(node), handle: '' };
    }
  } catch {
    /* treat a broken author node as absent */
  }
  return { name: '', handle: '' };
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return '';

    const paragraphs = safeQueryAll(post, 'p')
      .map((paragraph) => textOf(paragraph))
      .filter((text) => text !== '');
    if (paragraphs.length > 0) return paragraphs.join(' ');

    return textOf(post);
  } catch {
    return '';
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return media;

    const base = currentHref();
    const seen = new Set();
    for (const image of safeQueryAll(post, 'img[src], img[data-src]')) {
      if (media.length >= MAX_MEDIA) break;

      const raw = image.getAttribute('src') || image.getAttribute('data-src') || '';
      const src = toAbsoluteUrl(raw, base);
      if (src === '' || seen.has(src)) continue;

      const width = measureImage(image, 'naturalWidth', 'width');
      const height = measureImage(image, 'naturalHeight', 'height');
      // A 0 axis is unknown, not small: jsdom has no layout and fixtures carry
      // no intrinsic size, and real lazy-loaded images may not have decoded
      // yet. Only a known (>0) dimension below the threshold disqualifies the
      // image, so `<img width="640">` with no height is still accepted.
      const tooSmall = (width > 0 && width < MIN_MEDIA_SIZE)
        || (height > 0 && height < MIN_MEDIA_SIZE);
      if (tooSmall) continue;

      seen.add(src);
      media.push({ src, alt: image.getAttribute('alt') ?? '', type: 'image' });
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
  try {
    if (!post || typeof post.querySelector !== 'function') return null;
    return safeQuery(post, MOUNT_SELECTOR) ?? safeQuery(post, MOUNT_FALLBACK_SELECTOR);
  } catch {
    return null;
  }
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, POST_SELECTOR);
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
export const generic = {
  id: 'generic',
  name: 'Generic',
  hosts: [],
  match: () => true,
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
  hideDuringCapture: ['.share-bar', '[class*="cookie"]'],
};

registerSite(generic);

export default generic;
