/**
 * Habr site adapter.
 *
 * Covers both surfaces: feed cards (`article.tm-articles-list__item`) and the
 * article page, whose root is the `article` that contains `.tm-article-body`.
 * Permalinks come from the title link on feed cards and from the canonical
 * `<link>` on article pages.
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

/** A card in a feed or hub listing. */
const LIST_ITEM_SELECTOR = 'article.tm-articles-list__item';
/** Body container on an article page. */
const BODY_SELECTOR = '.tm-article-body';
/** Title element, shared by cards and article pages. */
const TITLE_SELECTOR = '.tm-title';
/** Author name element. */
const AUTHOR_SELECTOR = '.tm-user-info__username';
/** Article text: full body on the page, lead on a feed card. */
const TEXT_SELECTOR = '.article-formatted-body, .tm-article-snippet__lead';
/** Actions row on an article page. */
const CONTROLS_SELECTOR = '.tm-article-controls, .tm-article-buttons';

/** The current page href, or undefined outside a DOM. */
function currentHref() {
  try {
    const href = globalThis.location?.href;
    if (typeof href === 'string' && href !== '') return href;
  } catch {
    /* location can be unavailable in a sandboxed context */
  }
  return undefined;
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
 * @param {Element|null|undefined} post
 * @returns {Document|null}
 */
function documentOf(post) {
  try {
    return post?.ownerDocument ?? globalThis.document ?? null;
  } catch {
    return null;
  }
}

/**
 * The article page root: the `article` wrapping `.tm-article-body`, or the
 * body container itself when no article element wraps it.
 *
 * @param {Element} body
 * @returns {Element}
 */
function articleRootOf(body) {
  return shadowClosest(body, 'article') ?? body;
}

/**
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} feed cards, else the single article page root
 */
function findPosts(root) {
  const items = shadowQueryAll(root, LIST_ITEM_SELECTOR);
  if (items.length > 0) {
    return items.filter(
      (item) => !items.some((other) => other !== item && other.contains(item)),
    );
  }

  const body = shadowQueryAll(root, BODY_SELECTOR)[0];
  return body ? [articleRootOf(body)] : [];
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  const item = shadowClosest(node, LIST_ITEM_SELECTOR);
  if (item) return item;

  const body = shadowClosest(node, BODY_SELECTOR);
  if (body) return articleRootOf(body);

  return shadowClosest(node, 'article, .tm-article-page');
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  try {
    if (!post || typeof post.querySelector !== 'function') return '';
    const base = currentHref();

    let isList = false;
    try {
      isList = typeof post.matches === 'function' && post.matches(LIST_ITEM_SELECTOR);
    } catch {
      isList = false;
    }

    if (isList) {
      const link = post.querySelector(`${TITLE_SELECTOR} a[href]`)
        ?? post.querySelector('a[href]');
      return toAbsoluteUrl(link?.getAttribute('href'), base);
    }

    const canonical = documentOf(post)?.querySelector?.('link[rel="canonical"][href]');
    const canonicalUrl = toAbsoluteUrl(canonical?.getAttribute('href'), base);
    if (canonicalUrl !== '') return canonicalUrl;

    const titleLink = post.querySelector(`${TITLE_SELECTOR} a[href]`)
      ?? post.querySelector('a[href]');
    return toAbsoluteUrl(titleLink?.getAttribute('href'), base);
  } catch {
    return '';
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  return textOf(query(post, TITLE_SELECTOR));
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  return { name: textOf(query(post, AUTHOR_SELECTOR)), handle: '' };
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  return textOf(query(post, TEXT_SELECTOR));
}

/**
 * Images inside the article body (or the feed snippet), made absolute and
 * deduplicated.
 *
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  try {
    const body = query(post, TEXT_SELECTOR) ?? post;
    const base = currentHref();
    const seen = new Set();
    for (const image of shadowQueryAll(body, 'img[src]')) {
      const src = toAbsoluteUrl(image.getAttribute('src'), base);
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
    const controls = query(post, CONTROLS_SELECTOR);
    if (controls) return controls;

    const footer = query(post, 'footer')
      ?? documentOf(post)?.querySelector?.('footer');
    return footer ?? null;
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
export const habr = {
  id: 'habr',
  name: 'Habr',
  hosts: ['habr.com'],
  containerSelector: 'main, #layout, .tm-page',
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
  hideDuringCapture: ['.tm-article-ad', '.tm-svg-img', '[class*="promo"]'],
};

registerSite(habr);

export default habr;
