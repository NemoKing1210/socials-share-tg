/**
 * Medium site adapter.
 *
 * The article element is the post; the canonical link supplies the permalink,
 * the `h1` the title and `a[rel="author"]` the byline. Only images at least
 * 200 px wide are shared, which keeps avatars and icons out of the payload.
 * Medium's paywall overlay is listed in `hideDuringCapture`.
 *
 * Custom Medium publications on their own domains are out of 0.1.0 (see
 * `TODO.md`): only `medium.com` hosts resolve this adapter.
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

/** The article is the post. */
const ARTICLE_SELECTOR = 'article';
/** Read-time label in the story action area. */
const READ_TIME_SELECTOR = '[data-testid="storyReadTime"]';
/** Clap button, an alternate anchor in the story action area. */
const VOTE_ICON_SELECTOR = '.pw-multi-vote-icon';
/** Images narrower than this are chrome (avatars, icons, badges). */
const MIN_MEDIA_WIDTH = 200;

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
 * @param {Document|Element|ShadowRoot|null|undefined} root
 * @returns {Element[]} outermost article elements in discovery order
 */
function findPosts(root) {
  const articles = shadowQueryAll(root, ARTICLE_SELECTOR);
  return articles.filter(
    (article) => !articles.some(
      (other) => other !== article && other.contains(article),
    ),
  );
}

/**
 * @param {Node|null|undefined} node
 * @returns {Element|null}
 */
function resolvePost(node) {
  return shadowClosest(node, ARTICLE_SELECTOR);
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getUrl(post) {
  try {
    if (!post) return '';
    const base = currentHref();

    const canonical = documentOf(post)?.querySelector?.('link[rel="canonical"][href]');
    const canonicalUrl = toAbsoluteUrl(canonical?.getAttribute('href'), base);
    if (canonicalUrl !== '') return canonicalUrl;

    const profileLink = query(post, 'a[href*="medium.com"][href*="/@"]');
    return toAbsoluteUrl(profileLink?.getAttribute('href'), base);
  } catch {
    return '';
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  return textOf(query(post, 'h1'));
}

/**
 * @param {Element|null|undefined} post
 * @returns {{ name: string, handle: string }}
 */
function getAuthor(post) {
  return { name: textOf(query(post, 'a[rel="author"]')), handle: '' };
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  try {
    return shadowQueryAll(post, 'p')
      .map((paragraph) => textOf(paragraph))
      .filter((text) => text !== '')
      .join(' ');
  } catch {
    return '';
  }
}

/**
 * Declared or intrinsic width of an image, or 0 when unknown.
 *
 * @param {HTMLImageElement} image
 * @returns {number}
 */
function imageWidth(image) {
  const declared = Number.parseInt(image.getAttribute('width') ?? '', 10);
  if (Number.isFinite(declared) && declared > 0) return declared;

  const natural = image.naturalWidth;
  return typeof natural === 'number' && Number.isFinite(natural) && natural > 0
    ? natural
    : 0;
}

/**
 * Article images at least {@link MIN_MEDIA_WIDTH} px wide, absolute and
 * deduplicated.
 *
 * @param {Element|null|undefined} post
 * @returns {Array<{ src: string, alt: string, type: 'image' }>}
 */
function getMedia(post) {
  const media = [];
  try {
    const base = currentHref();
    const seen = new Set();
    for (const image of shadowQueryAll(post, 'img[src]')) {
      if (imageWidth(image) < MIN_MEDIA_WIDTH) continue;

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
 * The story action area (read time / clap row), falling back to the footer.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  try {
    const readTime = query(post, READ_TIME_SELECTOR);
    if (readTime?.parentElement) return readTime.parentElement;

    const voteIcon = query(post, VOTE_ICON_SELECTOR);
    if (voteIcon?.parentElement) return voteIcon.parentElement;

    return query(post, 'footer')
      ?? documentOf(post)?.querySelector?.('footer')
      ?? null;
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
export const medium = {
  id: 'medium',
  name: 'Medium',
  hosts: ['medium.com'],
  containerSelector: 'main, article',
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
    '[class*="paywall"]',
    '[data-testid="paywall"]',
    '[class*="meteredContent"]',
  ],
};

registerSite(medium);

export default medium;
