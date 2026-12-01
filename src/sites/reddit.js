/**
 * Reddit site adapter.
 *
 * Reddit's current UI renders every post as a `<shreddit-post>` custom element
 * whose action bar lives at least partly in an open shadow root, so the adapter
 * reads through shadow boundaries with the shared helpers. Old Reddit is served
 * by the classic `#siteTable .thing` markup under `old.reddit.com`; both
 * variants share the same adapter contract.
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

/** New Reddit's post element. */
const NEW_POST_SELECTOR = 'shreddit-post';
/** Old Reddit's post element inside the listing table. */
const OLD_POST_SELECTOR = '#siteTable .thing';
/** Either post variant, nearest ancestor first. */
const POST_SELECTOR = 'shreddit-post, .thing';

/** New Reddit permalinks are site-relative. */
const NEW_REDDIT_BASE = 'https://www.reddit.com';

/** Where a post image may live in the new UI. */
const NEW_MEDIA_SELECTOR = [
  '[slot="thumbnail"] img',
  '[slot="post-media-container"] img',
  'img[src*="preview"]',
].join(', ');

/** Where a post image may live in the old UI. */
const OLD_MEDIA_SELECTOR = '.thumbnail img, .expando img';

/**
 * `node`'s querySelector result, or null when the query throws.
 *
 * @param {Element|null|undefined} node
 * @param {string} selector
 * @returns {Element|null}
 */
function safeQuery(node, selector) {
  try {
    return node?.querySelector?.(selector) ?? null;
  } catch {
    return null;
  }
}

/**
 * `root`'s querySelectorAll result as an array, or [] when the query throws.
 *
 * @param {Document|Element|null|undefined} root
 * @param {string} selector
 * @returns {Element[]}
 */
function safeQueryAll(root, selector) {
  try {
    return Array.from(root?.querySelectorAll?.(selector) ?? []);
  } catch {
    return [];
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {boolean}
 */
function isNewPost(post) {
  try {
    return typeof post?.matches === 'function' && post.matches(NEW_POST_SELECTOR);
  } catch {
    return false;
  }
}

/**
 * A base URL that belongs to `post`'s own document. Using the element's
 * `baseURI` (rather than the global `location`) keeps resolution correct when
 * several fixtures/pages coexist.
 *
 * @param {Element|null|undefined} post
 * @returns {string|undefined}
 */
function baseOf(post) {
  try {
    const base = post?.ownerDocument?.baseURI;
    return typeof base === 'string' && base !== '' ? base : undefined;
  } catch {
    return undefined;
  }
}

/**
 * @param {Document|Element|null|undefined} root
 * @returns {Element[]} outermost posts, new UI first, in discovery order
 */
function findPosts(root) {
  const posts = [];
  try {
    if (!root || typeof root.querySelectorAll !== 'function') return posts;

    const seen = new Set();
    const candidates = [
      ...shadowQueryAll(root, NEW_POST_SELECTOR),
      ...safeQueryAll(root, OLD_POST_SELECTOR),
    ];

    for (const post of candidates) {
      if (seen.has(post)) continue;
      seen.add(post);

      // A nested post is part of its ancestor's card: keep only the outermost.
      let ancestor = null;
      try {
        ancestor = post.parentElement?.closest?.(POST_SELECTOR) ?? null;
      } catch {
        ancestor = null;
      }
      if (ancestor === null) posts.push(post);
    }
  } catch {
    /* keep whatever was collected before the hostile node */
  }
  return posts;
}

/**
 * Walk up from a comment, click target or nested node to the owning post.
 *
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

    if (isNewPost(post)) {
      return toAbsoluteUrl(post.getAttribute('permalink'), NEW_REDDIT_BASE);
    }

    const link = safeQuery(post, '.title a');
    const fromLink = toAbsoluteUrl(link?.href, baseOf(post));
    if (fromLink !== '') return fromLink;
    return toAbsoluteUrl(post.getAttribute('data-permalink'), baseOf(post));
  } catch {
    return '';
  }
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getTitle(post) {
  try {
    if (!post) return '';

    if (isNewPost(post)) {
      const title = post.getAttribute('post-title');
      if (typeof title === 'string' && title.trim() !== '') {
        return title.replace(/\s+/g, ' ').trim();
      }
      return textOf(shadowQueryAll(post, '[slot="title"]')[0]);
    }

    return textOf(safeQuery(post, '.title a'));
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
    if (!post) return { name: '', handle: '' };

    const raw = isNewPost(post)
      ? post.getAttribute('author') ?? ''
      : textOf(safeQuery(post, '.author'));
    const name = raw.replace(/^u\//i, '').trim();
    return { name, handle: name === '' ? '' : `u/${name}` };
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
    if (!post) return '';

    const body = isNewPost(post)
      ? shadowQueryAll(post, '[slot="text-body"]')[0]
      : safeQuery(post, '.usertext-body');
    return textOf(body);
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
    if (!post) return media;

    const newPost = isNewPost(post);
    const images = newPost
      ? shadowQueryAll(post, NEW_MEDIA_SELECTOR)
      : safeQueryAll(post, OLD_MEDIA_SELECTOR);
    const base = baseOf(post);
    const seen = new Set();

    for (const image of images) {
      const raw = image.getAttribute('src') || image.getAttribute('data-src') || '';
      const src = toAbsoluteUrl(raw, base);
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
    if (!post) return null;

    if (isNewPost(post)) {
      const actionButton = shadowQueryAll(post, 'shreddit-post-share-button, share-button')[0];
      if (actionButton) return actionButton;
      return safeQuery(post, '[slot="post-actions"]');
    }

    return safeQuery(post, '.flat-list.buttons');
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
export const reddit = {
  id: 'reddit',
  name: 'Reddit',
  hosts: ['reddit.com'],
  shadow: true,
  containerSelector: 'shreddit-feed, #siteTable, main',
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
  hideDuringCapture: ['.promoted', '[data-testid="promoted-label"]', '.comment-skeleton'],
};

registerSite(reddit);

export default reddit;
