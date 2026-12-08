/**
 * Instagram site adapter.
 *
 * Instagram renders the feed and a post permalink with the same structure: an
 * `article` inside `main`, a `header` with the author's profile link and
 * avatar, a media area (a single image or a carousel list), an action
 * `section` with the like/comment/share buttons, and a caption block outside
 * the media card.
 *
 * Every method is total: a hostile page, a detached node or a missing DOM
 * yields the documented safe default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  shadowClosest,
  lightQueryAll as shadowQueryAll,
  textOf,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

/** Feed/timeline containers the lifecycle observes. */
const CONTAINER_SELECTOR = 'main, [role="main"]';
/** Ordered permalink sources inside a post. */
const PERMALINK_SELECTOR = 'a[href*="/p/"], a[href*="/reels/"], a[href*="/reel/"]';
/** Media card candidates; carousels are lists of slides. */
const MEDIA_AREA_SELECTOR = '[class*="media"], [class*="carousel"]';
/** The native share control (a `div[role="button"]` around an SVG). */
const SHARE_SELECTOR = '[aria-label], button, [role="button"]';
/** The share glyph's accessible name. */
const SHARE_TEXT = /Поделиться|Share/i;
/** A bare engagement count, never caption text. */
const COUNT_TEXT = /^[\d\s.,]+(?:[KkMm]|тыс\.?|млн)?$/;
/** Header separators and chrome labels that must not become the caption. */
const CHROME_TEXT = /^[•·.\s]+$|^(Оригинальное аудио|Original audio|Ещё|More|Посмотреть перевод|See translation)$/i;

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

/**
 * `node`'s querySelectorAll result as an array, or [] when the query throws.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @param {string} selector
 * @returns {Element[]}
 */
function safeQueryAll(root, selector) {
  try {
    return shadowQueryAll(root, selector);
  } catch {
    return [];
  }
}

/**
 * Containers to search for posts. The lifecycle already passes one container,
 * but tests (and other callers) may pass the document, so locate the
 * containers from either root. A non-container element is used as-is.
 *
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]}
 */
function containerRoots(root) {
  if (!root) return [];
  const containers = safeQueryAll(root, CONTAINER_SELECTOR);
  if (containers.length > 0) return containers;
  return root.nodeType === 1 ? [root] : [];
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost posts in discovery order
 */
function findPosts(root) {
  const articles = [];
  const seen = new Set();
  for (const container of containerRoots(root)) {
    for (const article of safeQueryAll(container, 'article')) {
      if (seen.has(article)) continue;
      seen.add(article);
      articles.push(article);
    }
  }
  // A nested article (a quote card, say) is part of its ancestor's content.
  return articles.filter((article) => !articles.some(
    (other) => other !== article && other.contains(article),
  ));
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return '';
    const links = safeQueryAll(post, PERMALINK_SELECTOR);
    const withTime = links.find((link) => link.querySelector('time'));
    const link = withTime ?? links[0];
    if (!link) return '';
    return toAbsoluteUrl(link.getAttribute('href'), currentHref());
  } catch {
    return '';
  }
}

/**
 * Whether `anchor` points at the post author's own profile.
 *
 * @param {Element} anchor
 * @param {string} authorName
 * @returns {boolean}
 */
function isAuthorAnchor(anchor, authorName) {
  if (authorName === '') return false;
  const href = anchor.getAttribute('href');
  if (typeof href !== 'string' || !href.startsWith('/')) return false;
  return usernameFromHref(href) === authorName;
}

/**
 * The caption's text with the author's own profile anchor removed, so a
 * caption like `<a href="/ann.dev/">ann.dev</a> A calm morning…` yields only
 * the body.
 *
 * @param {Element} candidate
 * @param {string} authorName
 * @returns {string}
 */
function captionText(candidate, authorName) {
  const copy = candidate.cloneNode(true);
  for (const anchor of safeQueryAll(copy, 'a[href]')) {
    if (isAuthorAnchor(anchor, authorName)) {
      anchor.parentNode?.removeChild(anchor);
    }
  }
  return textOf(copy);
}

/**
 * The caption block (`h1` or a `[class*="caption"]`), outside the `header`.
 * The author's profile link is stripped before the text is read.
 *
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return '';
    const authorName = getAuthor(post).name;
    for (const candidate of safeQueryAll(post, 'h1, [class*="caption"]')) {
      if (shadowClosest(candidate, 'header')) continue;
      const text = captionText(candidate, authorName);
      if (text !== '') return text;
    }

    // Current markup: the caption is a plain `[dir="auto"]` text block; the
    // header handle, timestamp and audio label all live inside links.
    for (const node of safeQueryAll(post, '[dir="auto"]')) {
      if (shadowClosest(node, 'a')) continue;
      if (node.closest('time') || node.querySelector('time')) continue;
      if (shadowClosest(node, '[dir="auto"]') !== node) continue;
      const raw = textOf(node);
      if (raw === '' || COUNT_TEXT.test(raw) || CHROME_TEXT.test(raw)) continue;
      if (raw === authorName) continue;
      const text = captionText(node, authorName);
      if (text !== '') return text;
    }
  } catch {
    /* treat a broken caption as absent */
  }
  return '';
}

/**
 * `href`'s first path segment: `/ann.dev/` becomes `ann.dev`.
 *
 * @param {string} href
 * @returns {string}
 */
function usernameFromHref(href) {
  const path = String(href).split(/[?#]/, 1)[0];
  const segment = path.split('/').filter(Boolean)[0] ?? '';
  if (segment === '') return '';
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** Path segments that are app routes, not profile usernames. */
const RESERVED_PATH = /^(p|reel|reels|explore|accounts|direct|stories|about|legal|api|emails|session|challenge|developer|privacy|terms)$/i;

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') {
      return { name: '', handle: '' };
    }

    for (const link of safeQueryAll(post, 'header a[href]')) {
      const href = link.getAttribute('href') ?? '';
      if (!href.startsWith('/')) continue;
      const name = usernameFromHref(href);
      if (name !== '') return { name, handle: '' };
    }

    // Current markup has no `header`: the author is the first profile link.
    for (const link of safeQueryAll(post, 'a[href]')) {
      const href = link.getAttribute('href') ?? '';
      if (!href.startsWith('/')) continue;
      const name = usernameFromHref(href);
      if (name === '' || RESERVED_PATH.test(name)) continue;
      if (textOf(link) === '') continue;
      return { name, handle: '' };
    }

    for (const image of safeQueryAll(post, 'header img[alt]')) {
      const alt = (image.getAttribute('alt') ?? '').replace(/\s+profile\s+(picture|photo)$/i, '').trim();
      if (alt !== '') return { name: alt, handle: '' };
    }
  } catch {
    /* treat a broken author node as absent */
  }
  return { name: '', handle: '' };
}

/**
 * The largest candidate in a `srcset` (`640w` and `2x` descriptors alike).
 *
 * @param {string|null} srcset
 * @param {string|undefined} base
 * @returns {string} absolute URL, or ''
 */
function largestSrcsetUrl(srcset, base) {
  if (typeof srcset !== 'string' || srcset.trim() === '') return '';
  let best = '';
  let bestWeight = Number.NEGATIVE_INFINITY;
  for (const entry of srcset.split(',')) {
    const [url, descriptor] = entry.trim().split(/\s+/);
    if (!url) continue;
    const weight = Number.parseFloat(descriptor ?? '');
    const value = Number.isFinite(weight) ? weight : 0;
    if (best === '' || value > bestWeight) {
      best = url;
      bestWeight = value;
    }
  }
  return best === '' ? '' : toAbsoluteUrl(best, base);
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
    const areas = safeQueryAll(post, MEDIA_AREA_SELECTOR);
    const scopes = areas.length > 0 ? areas : [post];
    const seen = new Set();

    for (const scope of scopes) {
      for (const image of safeQueryAll(scope, 'img[src], img[srcset]')) {
        // The avatar lives in the header and is never post media.
        if (shadowClosest(image, 'header')) continue;
        const alt = image.getAttribute('alt') ?? '';
        if (/профил|profile picture/i.test(alt)) continue;

        let src = toAbsoluteUrl(image.getAttribute('src'), base);
        // Profile photos are served from the `t51.2885-19` bucket.
        if (src.includes('/t51.2885-19/')) continue;
        if (src === '') src = largestSrcsetUrl(image.getAttribute('srcset'), base);
        if (src === '' || seen.has(src)) continue;

        seen.add(src);
        media.push({
          src,
          alt,
          type: 'image',
        });
      }
    }
  } catch {
    /* keep whatever was collected before the hostile node */
  }
  return media;
}

/**
 * The post's native share control. The glyph carries the accessible name, so
 * walk up to the button-like element that contains it.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function shareControl(post) {
  for (const node of safeQueryAll(post, SHARE_SELECTOR)) {
    let match = SHARE_TEXT.test(node.getAttribute('aria-label') ?? '');
    if (!match) {
      const glyph = node.querySelector?.('svg[aria-label]');
      match = Boolean(glyph && SHARE_TEXT.test(glyph.getAttribute('aria-label') ?? ''));
    }
    if (!match) continue;
    try {
      return node.closest('div[role="button"], button, [role="button"], a[role="button"]') ?? node;
    } catch {
      return node;
    }
  }
  return null;
}

/**
 * The action bar: the native share control in the current markup, or the
 * `section` holding the like/comment/share buttons in the legacy markup.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  try {
    if (!post || typeof post.querySelectorAll !== 'function') return null;
    const share = shareControl(post);
    if (share) return share;
    for (const section of safeQueryAll(post, 'section')) {
      if (section.querySelector('button')) return section;
    }
    return safeQueryAll(post, '[class*="action"]')[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, 'article');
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
export const instagram = {
  id: 'instagram',
  name: 'Instagram',
  hosts: ['instagram.com'],
  containerSelector: CONTAINER_SELECTOR,
  findPosts,
  resolvePost,
  getMountPoint,
  getUrl,
  getTitle: () => '',
  getAuthor,
  getText,
  getMedia,
  getCaptureNode,
  getTheme,
  hideDuringCapture: [
    '[aria-label="More options"]',
    '[aria-label*="Ещё"]',
    '[class*="Suggested"]',
  ],
};

registerSite(instagram);

export default instagram;
