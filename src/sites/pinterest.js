/**
 * Pinterest site adapter.
 *
 * Pinterest renders every pin card with a stable `[data-test-id="pin"]`
 * wrapper, both in the home grid and on a pin page. The adapter finds those
 * cards, reads the pin permalink and title from the card, and mounts the share
 * button in the pin's hover action bar.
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

/** Origin used when the page URL is unavailable (tests, sandboxed frames). */
const DEFAULT_ORIGIN = 'https://www.pinterest.com';

/** A pin card. */
const PIN_SELECTOR = '[data-test-id="pin"]';
/** Hover action bar inside a pin card. */
const ACTION_BAR_SELECTOR = '[data-test-id="pin-action-bar"]';
/** The pin's own footer area when the hover bar is absent. */
const FOOTER_SELECTOR =
  '[data-test-id="pin-footer"], [data-test-id="pin-closeup-footer"], footer';
/** A generic action/footer container inside the pin root. */
// unverified: kept as a low-confidence fallback; confirm against live markup
const ACTION_CONTAINER_SELECTOR = '[class*="action"], [class*="footer"]';
/** Permalink to the pin. */
const PIN_LINK_SELECTOR = 'a[href*="/pin/"]';
/** Ordered title sources inside a pin. */
const TITLE_SELECTORS = [
  '[data-test-id="pin-title"]',
  'h1',
  '[class*="title"]',
];
/** Pin images, in the size Pinterest serves for cards and full pins. */
const MEDIA_SELECTOR = 'img[src*="/564x/"], img[src*="pinimg"]';
/** Explicit creator profile link. */
const PROFILE_SELECTOR = '[data-test-id="creator-profile-link"]';

/** The current page href, or the Pinterest origin outside a DOM. */
function currentBase() {
  try {
    const href = globalThis.location?.href;
    if (typeof href === 'string' && href !== '') return href;
  } catch {
    /* location can be unavailable in a sandboxed context */
  }
  return DEFAULT_ORIGIN;
}

/**
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element|null}
 */
function query(post, selector) {
  try {
    if (!post || typeof post.querySelector !== 'function') return null;
    return post.querySelector(selector);
  } catch {
    return null;
  }
}

/**
 * Whether `href` is a Pinterest profile path (`/user/`), not a pin or a
 * utility route.
 *
 * @param {string} href
 * @returns {boolean}
 */
function isProfileHref(href) {
  if (!href.startsWith('/') || href.includes('/pin/')) return false;
  const path = href.split(/[?#]/, 1)[0];
  return path.split('/').filter(Boolean).length > 0;
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost pin cards in discovery order
 */
function findPosts(root) {
  const pins = shadowQueryAll(root, PIN_SELECTOR);
  return pins.filter(
    (pin) => !pins.some((other) => other !== pin && other.contains(pin)),
  );
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, PIN_SELECTOR);
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  try {
    const link = query(post, PIN_LINK_SELECTOR);
    if (!link) return '';
    return toAbsoluteUrl(link.getAttribute('href'), currentBase());
  } catch {
    return '';
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  try {
    for (const selector of TITLE_SELECTORS) {
      const text = textOf(query(post, selector));
      if (text !== '') return text;
    }
  } catch {
    /* treat a broken title node as absent */
  }
  return '';
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  return getText(post);
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  try {
    const explicit = query(post, PROFILE_SELECTOR);
    if (explicit) {
      return { name: textOf(explicit), handle: '' };
    }

    if (!post || typeof post.querySelectorAll !== 'function') {
      return { name: '', handle: '' };
    }
    for (const link of post.querySelectorAll('a[href]')) {
      const href = link.getAttribute('href') ?? '';
      if (!isProfileHref(href)) continue;
      const name = textOf(link);
      if (name !== '') return { name, handle: '' };
    }
  } catch {
    /* treat a broken author node as absent */
  }
  return { name: '', handle: '' };
}

/**
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  try {
    const seen = new Set();
    for (const image of shadowQueryAll(post, MEDIA_SELECTOR)) {
      const src = toAbsoluteUrl(image.getAttribute('src'), currentBase());
      if (src === '' || seen.has(src)) continue;
      seen.add(src);
      media.push({ src, alt: image.getAttribute('alt') ?? '', type: 'image' });
    }
  } catch {
    /* keep whatever was collected before the hostile node */
  }
  return media;
}

/**
 * The pin's hover action bar, where the share button is mounted. When the
 * hover bar is absent, use the pin's own footer or action container; a
 * document-level footer is never used.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  try {
    if (!post || post.nodeType !== 1) return null;

    return query(post, ACTION_BAR_SELECTOR)
      ?? query(post, FOOTER_SELECTOR)
      ?? query(post, ACTION_CONTAINER_SELECTOR)
      ?? post;
  } catch {
    return null;
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getCaptureNode(post) {
  if (!post || post.nodeType !== 1) return null;
  return post;
}

/**
 * @returns {'light'|'dark'}
 */
function getTheme() {
  return pageTheme();
}

/** @type {import('./index.js').SiteAdapter} */
export const pinterest = {
  id: 'pinterest',
  name: 'Pinterest',
  hosts: ['pinterest.com'],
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
    '[data-test-id="pin-action-bar"]',
    '[data-test-id="related-pins"]',
  ],
};

registerSite(pinterest);

export default pinterest;
