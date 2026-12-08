/**
 * Facebook site adapter.
 *
 * Facebook's class names are build-obfuscated, so this adapter keys off the
 * stable ARIA roles and labels instead: posts are `role="article"`, the action
 * row is found through the share button's label (English and Russian), and the
 * permalink comes from a `/posts/` or `story_fbid` link.
 *
 * Every method is total: a hostile node or a missing DOM yields the documented
 * safe default instead of throwing.
 */
import { registerSite } from './index.js';
import {
  pageTheme,
  shadowClosest,
  lightQueryAll as shadowQueryAll,
  textOf,
} from './helpers.js';
import { toAbsoluteUrl } from '../utils/url.js';

/** Posts are ARIA articles. */
const POST_SELECTOR = '[role="article"]';
/** Anything in an article that proves it is a real post, not a widget. */
const POST_MARKER_SELECTOR =
  '[aria-label*="Share"], [aria-label*="Поделиться"], a[href*="/posts/"], a[href*="story_fbid"]';
/** The share action, whose parent is the action row to mount into. */
const SHARE_SELECTOR = '[aria-label*="Share"], [aria-label*="Поделиться"]';
/** Permalink sources inside a post. */
const URL_SELECTOR = 'a[href*="/posts/"], a[href*="story_fbid"]';
/** Main post body. */
const TEXT_SELECTOR = '[data-ad-preview="message"]';
/** Body fallback on posts that omit the preview attribute. */
const TEXT_FALLBACK_SELECTOR = '[dir="auto"]';
/** Containers that carry author/header chrome instead of the post copy. */
const AUTHOR_REGION_SELECTOR =
  'header, [role="heading"], h1, h2, h3, h4, h5, h6, a[href^="/"][role="link"], [data-ad-rendering-role="profile_name"]';
/** Author name, from the profile link. */
const AUTHOR_SELECTOR =
  'a[role="link"] strong, a[href^="/"][role="link"] span, h3 a';
/** Post media, from a photo link or a photo pagelet. */
const MEDIA_SELECTOR = 'a[href*="/photo"] img, [data-pagelet*="Photo"] img';
/** A trailing "See more"/"Ещё" control left in the text content. */
const SEE_MORE_SUFFIX = /\s*(?:…\s*)?(?:see more|ещё|еще)\s*$/i;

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
 * Whether `article` contains a marker that identifies it as a feed post.
 *
 * @param {Element} article
 * @returns {boolean}
 */
function isPost(article) {
  try {
    return article.querySelector(POST_MARKER_SELECTOR) !== null;
  } catch {
    return false;
  }
}

/**
 * Drop nested candidates so each post is returned once, as its outermost
 * element.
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
 * @returns {Element[]} post articles in discovery order
 */
function findPosts(root) {
  try {
    const articles = shadowQueryAll(root, POST_SELECTOR).filter(isPost);
    return outermost(articles);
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
    const link = first(post, URL_SELECTOR);
    return link ? toAbsoluteUrl(link.getAttribute('href')) : '';
  } catch {
    return '';
  }
}

/**
 * @returns {string} Facebook posts have no separate title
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
    return { name: textOf(first(post, AUTHOR_SELECTOR)), handle: '' };
  } catch {
    return { name: '', handle: '' };
  }
}

/**
 * Whether `node` holds a non-blank text node of its own (not only descendants).
 *
 * @param {Element|null|undefined} node
 * @returns {boolean}
 */
function hasDirectText(node) {
  try {
    for (const child of node?.childNodes ?? []) {
      if (
        child &&
        child.nodeType === 3 &&
        typeof child.nodeValue === 'string' &&
        child.nodeValue.trim() !== ''
      ) {
        return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Whether `node` belongs to the author/header chrome rather than the message.
 *
 * @param {Element|null|undefined} node
 * @param {Element|null|undefined} post
 * @returns {boolean}
 */
function isAuthorChrome(node, post) {
  try {
    if (!node || typeof node.closest !== 'function') return false;
    const region = node.closest(AUTHOR_REGION_SELECTOR);
    return Boolean(region && (!post || post.contains(region)));
  } catch {
    return false;
  }
}

/**
 * Best body fallback: the longest `[dir="auto"]` node carrying its own text
 * outside the author/header chrome. Facebook puts `dir="auto"` on the author
 * name too, and the header precedes the message.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function fallbackNode(post) {
  let best = null;
  let bestLength = 0;
  for (const candidate of shadowQueryAll(post, TEXT_FALLBACK_SELECTOR)) {
    if (isAuthorChrome(candidate, post) || !hasDirectText(candidate)) continue;
    const length = textOf(candidate).length;
    if (length > bestLength) {
      best = candidate;
      bestLength = length;
    }
  }
  return best;
}

/**
 * @param {Element|null|undefined} post
 * @returns {string}
 */
function getText(post) {
  try {
    const node = first(post, TEXT_SELECTOR) ?? fallbackNode(post);
    return textOf(node).replace(SEE_MORE_SUFFIX, '').trim();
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
    for (const image of shadowQueryAll(post, MEDIA_SELECTOR)) {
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
 * The share button's parent is the action row; a footer is the fallback.
 *
 * @param {Element|null|undefined} post
 * @returns {Element|null}
 */
function getMountPoint(post) {
  try {
    if (!post || typeof post.querySelector !== 'function') return null;

    const button = post.querySelector(SHARE_SELECTOR);
    if (button) {
      const parent = button.parentElement;
      return parent && post.contains(parent) ? parent : null;
    }
    return post.querySelector('footer');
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
export const facebook = {
  id: 'facebook',
  name: 'Facebook',
  hosts: ['facebook.com'],
  containerSelector: '[role="feed"], [role="main"]',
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
    '[data-ad-preview="message"] [role="button"]',
    'span[role="button"]',
    '[aria-label*="Sponsored"]',
    '[aria-label*="Реклама"]',
  ],
};

registerSite(facebook);

export default facebook;
