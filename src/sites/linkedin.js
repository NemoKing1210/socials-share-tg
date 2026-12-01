/**
 * LinkedIn site adapter.
 *
 * LinkedIn is a single-page app whose feed updates carry a stable activity urn
 * in `data-urn`, which is both the post marker and the permalink source; that
 * urn is far more reliable than the generated class names around it. Text,
 * author and media selectors are the public component names LinkedIn ships.
 *
 * Every method is total: a hostile node or a missing DOM yields the documented
 * safe default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  shadowClosest,
  shadowQueryAll,
  textOf,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

/** Feed updates are identified by their activity urn. */
const POST_SELECTOR = '[data-urn*="urn:li:activity"]';
/** The permalink urn inside a `data-urn` attribute. */
const URN_PATTERN = /urn:li:activity:[A-Za-z0-9:_-]+/;
/** Public permalink URL that carries the activity urn. */
const PERMALINK_BASE = 'https://www.linkedin.com/feed/update/';
/** Fallback permalink link on older/partial markup. */
const PERMALINK_SELECTOR = 'a[href*="/feed/update/"]';
/**
 * Post body, in modern and older markup. The text component is queried first
 * because the description wrapper can also hold the "see more" control.
 */
const TEXT_SELECTOR = '.update-components-text';
/** Older markup that exposes only the description wrapper. */
const TEXT_FALLBACK_SELECTOR = '.feed-shared-update-v2__description';
/** The "see more" control rendered inside the description wrapper. */
const SEE_MORE_BUTTON_SELECTOR = '.feed-shared-inline-show-more-text__button';
/** Actor name, with the accessible variant as a fallback. */
const AUTHOR_SELECTORS =
  '.update-components-actor__name, .update-components-actor__title span[aria-hidden="true"]';
/** Post media, in modern and older markup. */
const MEDIA_SELECTORS = '.update-components-image img, .feed-shared-image img';
/** The action bar the share button mounts into. */
const MOUNT_SELECTORS = '.social-details-social-actions, .feed-shared-social-action-bar';
/** Class-name fallback when LinkedIn renames the action bar. */
const MOUNT_FALLBACK_SELECTOR = '[class*="social-actions"]';

/**
 * First match for `selector` under `post`, or null.
 *
 * @param {Element|null|undefined} post
 * @param {string} selector
 * @returns {Element|null}
 */
function first(post, selector) {
  return shadowQueryAll(post, selector)[0] ?? null;
}

/**
 * Drop nested candidates so each update is returned once, as its outermost
 * element (a shared update can nest another activity marker).
 *
 * @param {Element[]} elements
 * @returns {Element[]}
 */
function outermost(elements) {
  return elements.filter(
    (element) => !elements.some((other) => other !== element && other.contains(element)),
  );
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} activity updates in discovery order
 */
function findPosts(root) {
  try {
    return outermost(shadowQueryAll(root, POST_SELECTOR));
  } catch {
    return [];
  }
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  try {
    return shadowClosest(node, POST_SELECTOR);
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
    if (!post) return '';

    if (typeof post.getAttribute === 'function') {
      const urn = post.getAttribute('data-urn');
      const match = typeof urn === 'string' ? urn.match(URN_PATTERN) : null;
      if (match) return toAbsoluteUrl(`${PERMALINK_BASE}${match[0]}/`);
    }

    const link = first(post, PERMALINK_SELECTOR);
    return link ? toAbsoluteUrl(link.getAttribute('href')) : '';
  } catch {
    return '';
  }
}

/**
 * @returns {string} LinkedIn posts have no separate title
 */
function getTitle() {
  return '';
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  try {
    return { name: textOf(first(post, AUTHOR_SELECTORS)), handle: '' };
  } catch {
    return { name: '', handle: '' };
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  try {
    const node = first(post, TEXT_SELECTOR) ?? first(post, TEXT_FALLBACK_SELECTOR);
    if (!node) return '';

    // The control sits inside the wrapper the text is read from, so drop it
    // from a copy; its label must never reach the shared text.
    try {
      if (typeof node.cloneNode === 'function') {
        const copy = node.cloneNode(true);
        if (copy && typeof copy.querySelectorAll === 'function') {
          for (const button of copy.querySelectorAll(SEE_MORE_BUTTON_SELECTOR)) {
            if (button && typeof button.remove === 'function') button.remove();
          }
        }
        return textOf(copy);
      }
    } catch {
      /* fall back to the live node below */
    }
    return textOf(node);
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
    const seen = new Set();
    for (const image of shadowQueryAll(post, MEDIA_SELECTORS)) {
      const src = toAbsoluteUrl(image.getAttribute('src'));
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
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  try {
    return first(post, MOUNT_SELECTORS) ?? first(post, MOUNT_FALLBACK_SELECTOR);
  } catch {
    return null;
  }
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
export const linkedin = {
  id: 'linkedin',
  name: 'LinkedIn',
  hosts: ['linkedin.com'],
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
    '.feed-shared-inline-show-more-text__button',
    '.update-components-header',
    '.feed-shared-update-v2__control-menu-container',
  ],
};

registerSite(linkedin);

export default linkedin;
